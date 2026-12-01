<script setup>
/*--------------------------------------------------------------------------------------------------------------------*/

import {ref, inject, watch, onMounted, onBeforeUnmount} from 'vue';

import ChartJS from 'chart.js/auto';

/*--------------------------------------------------------------------------------------------------------------------*/

import {decodeFloat32, WaterfallHistory} from './utils/Spectrum.js';

import {WaterfallRenderer} from './utils/WaterfallRenderer.js';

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
const WATERFALL_HEIGHT = 200;
const WATERFALL_INTERVAL = 50.0;

/*--------------------------------------------------------------------------------------------------------------------*/

const state = {
    samp_rate: 0.0,
    frequency: 0.0,
};

/*--------------------------------------------------------------------------------------------------------------------*/

const history = new WaterfallHistory(WATERFALL_HEIGHT, WATERFALL_INTERVAL);

/*--------------------------------------------------------------------------------------------------------------------*/

const canvasEl = ref(null);
const imageEl = ref(null);

let chartInstance = null;
let renderer = null;

let frameId = 0;
let frameTime = -Infinity;
let axesDirty = true;
let dirty = true;

/*--------------------------------------------------------------------------------------------------------------------*/
/* FUNCTIONS                                                                                                          */
/*--------------------------------------------------------------------------------------------------------------------*/

const getCssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/*--------------------------------------------------------------------------------------------------------------------*/

const updateAxes = () => {

    /*----------------------------------------------------------------------------------------------------------------*/

    const startFreq = state.frequency - state.samp_rate / 2.0;
    const scales = chartInstance.options.scales;

    /*----------------------------------------------------------------------------------------------------------------*/

    scales.x.min = state.samp_rate > 0.0 ? startFreq : undefined;
    scales.x.max = state.samp_rate > 0.0 ? startFreq + state.samp_rate : undefined;
    scales.x.title.text = props.options['x-axis-label'];
    scales.y.title.text = props.options['y-axis-label'];

    /*----------------------------------------------------------------------------------------------------------------*/

    chartInstance.update('none');
};

/*--------------------------------------------------------------------------------------------------------------------*/

const renderWaterfall = () => {

    /*----------------------------------------------------------------------------------------------------------------*/

    const canvas = imageEl.value;
    const area = chartInstance.chartArea;

    /*----------------------------------------------------------------------------------------------------------------*/

    if(canvas.width !== chartInstance.canvas.width || canvas.height !== chartInstance.canvas.height)
    {
        canvas.width = chartInstance.canvas.width;
        canvas.height = chartInstance.canvas.height;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    const context = canvas.getContext('2d');

    context.clearRect(0, 0, canvas.width, canvas.height);

    /*----------------------------------------------------------------------------------------------------------------*/

    if(props.enabled[props.variables1[0]])
    {
        const dpr = chartInstance.currentDevicePixelRatio;
        const left = Math.round(area.left * dpr);
        const top = Math.round(area.top * dpr);
        const width = Math.round(area.right * dpr) - left;
        const height = Math.round(area.bottom * dpr) - top;
        const min = Number(props.options['y-min']);
        const max = Number(props.options['y-max']);

        renderer.draw(context, history, {left, top, width, height}, min, max);
    }
};

/*--------------------------------------------------------------------------------------------------------------------*/

const renderFrame = (time) => {

    frameId = requestAnimationFrame(renderFrame);

    if(dirty && time - frameTime >= FRAME_INTERVAL && chartInstance.chartArea)
    {
        if(axesDirty)
        {
            updateAxes();

            axesDirty = false;
        }

        renderWaterfall();

        dirty = false;
        frameTime = time;
    }
};

/*--------------------------------------------------------------------------------------------------------------------*/

const callback = (data) => {

    const sampRateData = decodeFloat32(data[0x0F0EF2C0]);
    const frequencyData = decodeFloat32(data[0x1551E55F]);
    const spectrumData = decodeFloat32(data[0x0092418B]);

    /*----------------------------------------------------------------------------------------------------------------*/

    const sampRate = sampRateData.length === 1 && Number.isFinite(sampRateData[0]) ? sampRateData[0] : state.samp_rate;
    const frequency = frequencyData.length === 1 && Number.isFinite(frequencyData[0]) ? frequencyData[0] : state.frequency;
    const size = spectrumData.length > 0 ? spectrumData.length : history.rows[0].length;
    const time = performance.now();

    /*----------------------------------------------------------------------------------------------------------------*/

    if(sampRate !== state.samp_rate || frequency !== state.frequency || size !== history.rows[0].length)
    {
        state.samp_rate = sampRate;
        state.frequency = frequency;

        history.reset(size, time);
        renderer.reset();
        axesDirty = true;
        dirty = true;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    if(spectrumData.length > 0 && props.enabled[props.variables1[0]])
    {
        history.push(spectrumData, time);

        dirty = true;
    }
};

/*--------------------------------------------------------------------------------------------------------------------*/

watch(() => [props.enabled, props.options], () => {

    axesDirty = true;
    dirty = true;

}, {deep: true});

/*--------------------------------------------------------------------------------------------------------------------*/
/* INITIALIZATION                                                                                                     */
/*--------------------------------------------------------------------------------------------------------------------*/

onMounted(() => {

    /*----------------------------------------------------------------------------------------------------------------*/

    renderer = new WaterfallRenderer(WATERFALL_HEIGHT);

    history.reset(0, performance.now());

    const textColor = getCssVar('--bs-fg-body');

    const borderColor = getCssVar('--bs-border-color');

    /*----------------------------------------------------------------------------------------------------------------*/

    chartInstance = new ChartJS(canvasEl.value.getContext('2d'), {
        type: 'scatter',
        data: {datasets: []},
        options: {
            animation: false,
            onResize: () => {

                dirty = true;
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
                    title: {
                        display: true,
                        color: textColor,
                        text: props.options['x-axis-label']
                    },
                    ticks: {
                        reverse: false,
                        color: textColor
                    },
                    grid: {
                        color: borderColor
                    }
                },
                y: {
                    min: 0.0,
                    max: WATERFALL_HEIGHT * WATERFALL_INTERVAL / 1000.0,
                    title: {
                        display: true,
                        color: textColor,
                        text: props.options['y-axis-label']
                    },
                    ticks: {
                        callback: (value) => `${value} s`,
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

    frameId = requestAnimationFrame(renderFrame);

    console.log('Hello from Waterfall Sink');

    nss.register(props.variables1[0], callback);

    /*----------------------------------------------------------------------------------------------------------------*/
});

/*--------------------------------------------------------------------------------------------------------------------*/

onBeforeUnmount(() => {

    /*----------------------------------------------------------------------------------------------------------------*/

    console.log('Bye from Waterfall Sink');

    /*----------------------------------------------------------------------------------------------------------------*/

    nss.unregister(props.variables1[0], callback);

    /*----------------------------------------------------------------------------------------------------------------*/

    cancelAnimationFrame(frameId);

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
