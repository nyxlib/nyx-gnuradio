<script setup>
/*--------------------------------------------------------------------------------------------------------------------*/

import {ref, inject, watch, onMounted, onBeforeUnmount} from 'vue';

import ChartJS from 'chart.js/auto';

/*--------------------------------------------------------------------------------------------------------------------*/

import {createFrameScheduler} from './utils/FrameScheduler.js';

import {decodeFloat32} from './utils/Spectrum.js';

import {ConstellationHistory} from './utils/Constellation.js';

/*--------------------------------------------------------------------------------------------------------------------*/
/* VARIABLES                                                                                                          */
/*--------------------------------------------------------------------------------------------------------------------*/

const nss = inject('nss');

/*--------------------------------------------------------------------------------------------------------------------*/

const props = defineProps({
    variables1: {
        type: Object,
        required: true,
    },
    enabled: {
        type: Object,
        required: true,
    },
    options: {
        type: Object,
        required: true,
    },
});

/*--------------------------------------------------------------------------------------------------------------------*/

const FRAME_INTERVAL = 1000.0 / 30.0;
const POINT_CAPACITY = 8192;
const POINT_SIZE = 2.0;

const POINT_COLORS = ['#36a2eb', '#ff6384', '#ffcd56', '#4bc0c0', '#9966ff', '#ff9f40'];

/*--------------------------------------------------------------------------------------------------------------------*/

const histories = new Map();
const callbacks = {};

/*--------------------------------------------------------------------------------------------------------------------*/

const canvasEl = ref(null);
const imageEl = ref(null);

const frameScheduler = createFrameScheduler(() => renderFrame(), FRAME_INTERVAL);

let chartInstance = null;
let expiryTimer = null;
let axesDirty = true;

/*--------------------------------------------------------------------------------------------------------------------*/
/* FUNCTIONS                                                                                                          */
/*--------------------------------------------------------------------------------------------------------------------*/

const getCssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/*--------------------------------------------------------------------------------------------------------------------*/

const getOption = (name, fallback) => {

    const value = Number(props.options[name] ?? fallback);

    return Number.isFinite(value) ? value : fallback;
};

/*--------------------------------------------------------------------------------------------------------------------*/

const updateAxes = () => {

    /*----------------------------------------------------------------------------------------------------------------*/

    const scales = chartInstance.options.scales;

    const xMin = getOption('x-min', -2.0);
    const xMax = getOption('x-max', +2.0);
    const yMin = getOption('y-min', -2.0);
    const yMax = getOption('y-max', +2.0);

    /*----------------------------------------------------------------------------------------------------------------*/

    scales.x.min = xMin;
    scales.x.max = xMax > xMin ? xMax : xMin + 1.0;
    scales.y.min = yMin;
    scales.y.max = yMax > yMin ? yMax : yMin + 1.0;
    scales.x.title.text = props.options['x-axis-label'] ?? 'In-phase (I)';
    scales.y.title.text = props.options['y-axis-label'] ?? 'Quadrature (Q)';

    chartInstance.update('none');
};

/*--------------------------------------------------------------------------------------------------------------------*/

const renderConstellation = () => {

    /*----------------------------------------------------------------------------------------------------------------*/

    const canvas = imageEl.value;
    const area = chartInstance.chartArea;
    const scales = chartInstance.scales;
    const dpr = chartInstance.currentDevicePixelRatio;

    if(canvas.width !== chartInstance.canvas.width || canvas.height !== chartInstance.canvas.height)
    {
        canvas.width = chartInstance.canvas.width;
        canvas.height = chartInstance.canvas.height;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    const context = canvas.getContext('2d');
    const size = POINT_SIZE * dpr;
    const xScale = area.width * dpr / (scales.x.max - scales.x.min);
    const yScale = area.height * dpr / (scales.y.max - scales.y.min);

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.beginPath();
    context.rect(area.left * dpr, area.top * dpr, area.width * dpr, area.height * dpr);
    context.clip();

    /*----------------------------------------------------------------------------------------------------------------*/

    for(let i = 0; i < props.variables1.length; i++)
    {
        const variable = props.variables1[i];
        const history = histories.get(variable);

        if(!history || !props.enabled[variable])
        {
            continue;
        }

        context.fillStyle = POINT_COLORS[i % POINT_COLORS.length];

        for(let j = 0; j < history.length; j++)
        {
            const index = (history.head + j) % history.capacity;
            const real = history.samples[index * 2 + 0];
            const imag = history.samples[index * 2 + 1];

            if(real < scales.x.min || real > scales.x.max || imag < scales.y.min || imag > scales.y.max)
            {
                continue;
            }

            const x = area.left * dpr + (real - scales.x.min) * xScale;
            const y = area.bottom * dpr - (imag - scales.y.min) * yScale;

            context.fillRect(x - size / 2.0, y - size / 2.0, size, size);
        }
    }

    context.restore();
};

/*--------------------------------------------------------------------------------------------------------------------*/

const renderFrame = () => {

    if(!chartInstance.chartArea)
    {
        return;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    clearTimeout(expiryTimer);

    expiryTimer = null;

    if(axesDirty)
    {
        updateAxes();

        axesDirty = false;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    const time = performance.now();
    const persistence = Math.max(0.05, getOption('persistence', 1.0)) * 1000.0;

    let nextExpiry = Infinity;

    for(const history of histories.values())
    {
        history.expire(time, persistence);

        nextExpiry = Math.min(nextExpiry, history.nextExpiry(persistence));
    }

    renderConstellation();

    /*----------------------------------------------------------------------------------------------------------------*/

    if(Number.isFinite(nextExpiry))
    {
        expiryTimer = setTimeout(() => {

            expiryTimer = null;

            frameScheduler.request();

        }, Math.max(1.0, nextExpiry - performance.now()));
    }
};

/*--------------------------------------------------------------------------------------------------------------------*/

for(const variable of props.variables1)
{
    callbacks[variable] = (data) => {

        if(!props.enabled[variable])
        {
            return;
        }

        // The samples field contains interleaved Float32 pairs: I0, Q0, I1, Q1, ...

        const samples = decodeFloat32(data[0x0092418B]);

        if(samples.length === 0 || samples.length % 2 !== 0)
        {
            return;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        let history = histories.get(variable);

        if(!history)
        {
            history = new ConstellationHistory(POINT_CAPACITY);

            histories.set(variable, history);
        }

        if(history.push(samples, performance.now()))
        {
            frameScheduler.request();
        }
    };
}

/*--------------------------------------------------------------------------------------------------------------------*/

watch(() => [props.enabled, props.options], () => {

    for(const [variable, history] of histories)
    {
        if(!props.enabled[variable])
        {
            history.clear();
        }
    }

    axesDirty = true;
    frameScheduler.request();

}, {deep: true});

/*--------------------------------------------------------------------------------------------------------------------*/
/* INITIALIZATION                                                                                                     */
/*--------------------------------------------------------------------------------------------------------------------*/

onMounted(() => {

    /*----------------------------------------------------------------------------------------------------------------*/

    const textColor = getCssVar('--bs-fg-body');

    const borderColor = getCssVar('--bs-border-color');

    /*----------------------------------------------------------------------------------------------------------------*/

    chartInstance = new ChartJS(canvasEl.value.getContext('2d'), {
        type: 'scatter',
        data: {datasets: []},
        options: {
            animation: false,
            onResize: () => {

                frameScheduler.request();
            },
            responsive: true,
            maintainAspectRatio: false,
            elements: {
                line: {
                    tension: 0,
                    pointRadius: 0
                },
                point: {
                    radius: 0,
                    hitRadius: 0,
                    hoverRadius: 0
                }
            },
            scales: {
                x: {
                    type: 'linear',
                    min: -2.0,
                    max: +2.0,
                    title: {
                        display: true,
                        color: textColor,
                        text: props.options['x-axis-label'] ?? 'In-phase (I)'
                    },
                    ticks: {
                        color: textColor
                    },
                    grid: {
                        color: borderColor
                    }
                },
                y: {
                    type: 'linear',
                    min: -2.0,
                    max: +2.0,
                    title: {
                        display: true,
                        color: textColor,
                        text: props.options['y-axis-label'] ?? 'Quadrature (Q)'
                    },
                    ticks: {
                        color: textColor
                    },
                    grid: {
                        color: borderColor
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    enabled: false
                }
            },
            interaction: {
                mode: null
            }
        }
    });

    /*----------------------------------------------------------------------------------------------------------------*/

    frameScheduler.request();

    console.log('Hello from Constellation Sink');

    for(const variable of props.variables1)
    {
        nss.register(variable, callbacks[variable]);
    }

    /*----------------------------------------------------------------------------------------------------------------*/
});

/*--------------------------------------------------------------------------------------------------------------------*/

onBeforeUnmount(() => {

    /*----------------------------------------------------------------------------------------------------------------*/

    console.log('Bye from Constellation Sink');

    /*----------------------------------------------------------------------------------------------------------------*/

    for(const variable of props.variables1)
    {
        nss.unregister(variable, callbacks[variable]);
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    frameScheduler.cancel();

    clearTimeout(expiryTimer);

    chartInstance?.destroy();

    /*----------------------------------------------------------------------------------------------------------------*/
});

/*--------------------------------------------------------------------------------------------------------------------*/
</script>

<template>

    <!-- *********************************************************************************************************** -->

    <div class="position-relative h-100 w-100">
        <canvas class="h-100 w-100" ref="canvasEl"></canvas>
        <canvas class="position-absolute top-0 start-0 h-100 w-100" ref="imageEl" style="pointer-events: none;"></canvas>
    </div>

    <!-- *********************************************************************************************************** -->

</template>
