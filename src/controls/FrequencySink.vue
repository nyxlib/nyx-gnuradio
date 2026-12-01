<script setup>
/*--------------------------------------------------------------------------------------------------------------------*/

import {ref, inject, watch, onMounted, onBeforeUnmount} from 'vue';

import ChartJS from 'chart.js/auto';

/*--------------------------------------------------------------------------------------------------------------------*/

import {decodeFloat32, accumulateMax, reduceMax} from './utils/Spectrum.js';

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

/*--------------------------------------------------------------------------------------------------------------------*/

const state = {
    samp_rate: 0.0,
    frequency: 0.0,
};

/*--------------------------------------------------------------------------------------------------------------------*/

const datasets = new Map();
const callbacks = {};

/*--------------------------------------------------------------------------------------------------------------------*/

const canvasEl = ref(null);

let chartInstance = null;

let frameId = 0;
let frameTime = -Infinity;
let dirty = false;

/*--------------------------------------------------------------------------------------------------------------------*/
/* FUNCTIONS                                                                                                          */
/*--------------------------------------------------------------------------------------------------------------------*/

const getCssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/*--------------------------------------------------------------------------------------------------------------------*/

const updateDataset = (dataset, width, startFreq) => {

    /*----------------------------------------------------------------------------------------------------------------*/

    if(dataset.pending)
    {
        dataset.latest.set(dataset.maximum);
        dataset.maximum.fill(-Infinity);
        dataset.pending = false;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    const size = dataset.latest.length;
    const length = Math.min(width, size);

    if(dataset.plot.data.length !== length)
    {
        dataset.reduced = new Float32Array(length);
        dataset.plot.data = Array.from({length}, () => ({x: 0.0, y: 0.0}));
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    reduceMax(dataset.latest, dataset.reduced);

    const points = dataset.plot.data;
    const step = state.samp_rate / size;

    for(let i = 0; i < length; i++)
    {
        points[i].x = startFreq + Math.floor(i * size / length) * step;
        points[i].y = Number.isFinite(dataset.reduced[i]) ? dataset.reduced[i] : null;
    }

    /*----------------------------------------------------------------------------------------------------------------*/
};

/*--------------------------------------------------------------------------------------------------------------------*/

const updatePlot = () => {

    /*----------------------------------------------------------------------------------------------------------------*/

    const area = chartInstance.chartArea;
    const width = Math.max(1, Math.floor(area.width * chartInstance.currentDevicePixelRatio));
    const startFreq = state.frequency - state.samp_rate / 2.0;

    /*----------------------------------------------------------------------------------------------------------------*/

    const scales = chartInstance.options.scales;

    scales.x.min = state.samp_rate > 0.0 ? startFreq : undefined;
    scales.x.max = state.samp_rate > 0.0 ? startFreq + state.samp_rate : undefined;
    scales.y.min = props.options['y-min'];
    scales.y.max = props.options['y-max'];
    scales.x.title.text = props.options['x-axis-label'];
    scales.y.title.text = props.options['y-axis-label'];

    /*----------------------------------------------------------------------------------------------------------------*/

    const plots = [];

    for(const variable of props.variables1)
    {
        const dataset = datasets.get(variable);

        if(dataset && props.enabled[variable])
        {
            updateDataset(dataset, width, startFreq);

            plots.push(dataset.plot);
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    chartInstance.data.datasets = plots;

    chartInstance.update('none');

    /*----------------------------------------------------------------------------------------------------------------*/
};

/*--------------------------------------------------------------------------------------------------------------------*/

const renderFrame = (time) => {

    frameId = requestAnimationFrame(renderFrame);

    if(dirty && time - frameTime >= FRAME_INTERVAL && chartInstance.chartArea)
    {
        updatePlot();

        dirty = false;
        frameTime = time;
    }
};

/*--------------------------------------------------------------------------------------------------------------------*/

for(const variable of props.variables1)
{
    callbacks[variable] = (data) => {

        const sampRateData = decodeFloat32(data[0x0F0EF2C0]);
        const frequencyData = decodeFloat32(data[0x1551E55F]);
        const spectrumData = decodeFloat32(data[0x0092418B]);

        /*------------------------------------------------------------------------------------------------------------*/

        const sampRate = sampRateData.length === 1 && Number.isFinite(sampRateData[0]) ? sampRateData[0] : state.samp_rate;
        const frequency = frequencyData.length === 1 && Number.isFinite(frequencyData[0]) ? frequencyData[0] : state.frequency;

        if(sampRate !== state.samp_rate || frequency !== state.frequency)
        {
            state.samp_rate = sampRate;
            state.frequency = frequency;

            datasets.clear();
            dirty = true;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        if(spectrumData.length === 0)
        {
            return;
        }

        let dataset = datasets.get(variable);

        if(!dataset || dataset.latest.length !== spectrumData.length)
        {
            dataset = {
                latest: new Float32Array(spectrumData.length),
                maximum: new Float32Array(spectrumData.length).fill(-Infinity),
                reduced: new Float32Array(0),
                pending: false,
                plot: {
                    label: variable,
                    data: [],
                    borderWidth: 1,
                },
            };

            datasets.set(variable, dataset);
        }

        /*------------------------------------------------------------------------------------------------------------*/

        dataset.latest.set(spectrumData);

        if(props.enabled[variable])
        {
            accumulateMax(dataset.maximum, spectrumData);

            dataset.pending = true;
            dirty = true;
        }

        /*------------------------------------------------------------------------------------------------------------*/
    };
}

/*--------------------------------------------------------------------------------------------------------------------*/

watch(() => [props.enabled, props.options], () => {

    for(const [variable, dataset] of datasets)
    {
        if(!props.enabled[variable])
        {
            dataset.maximum.fill(-Infinity);
            dataset.pending = false;
        }
    }

    dirty = true;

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
        type: 'line',
        data: {
            labels: [],
            datasets: []
        },
        options: {
            animation: false,
            parsing: false,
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
                        color: textColor
                    },
                    grid: {
                        color: borderColor
                    }
                },
                y: {
                    min: props.options['y-min'],
                    max: props.options['y-max'],
                    title: {
                        display: true,
                        color: textColor,
                        text: props.options['y-axis-label']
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
                },
            },
            interaction: {
                mode: null
            },
        }
    });

    /*----------------------------------------------------------------------------------------------------------------*/

    frameId = requestAnimationFrame(renderFrame);

    console.log('Hello from Frequency Sink');

    for(const variable of props.variables1)
    {
        nss.register(variable, callbacks[variable]);
    }

    /*----------------------------------------------------------------------------------------------------------------*/
});

/*--------------------------------------------------------------------------------------------------------------------*/

onBeforeUnmount(() => {

    /*----------------------------------------------------------------------------------------------------------------*/

    console.log('Bye from Frequency Sink');

    /*----------------------------------------------------------------------------------------------------------------*/

    for(const variable of props.variables1)
    {
        nss.unregister(variable, callbacks[variable]);
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    cancelAnimationFrame(frameId);

    chartInstance?.destroy();

    /*----------------------------------------------------------------------------------------------------------------*/
});

/*--------------------------------------------------------------------------------------------------------------------*/
</script>

<template>

    <!-- *********************************************************************************************************** -->

    <canvas class="h-100 w-100" ref="canvasEl"></canvas>

    <!-- *********************************************************************************************************** -->

</template>
