<script setup>
/*--------------------------------------------------------------------------------------------------------------------*/

import {ref, inject, watch, onMounted, onBeforeUnmount} from 'vue';

import ChartJS from 'chart.js/auto';

/*--------------------------------------------------------------------------------------------------------------------*/

import {createFrameScheduler} from './utils/FrameScheduler.js';

import {decodeFloat32} from './utils/Spectrum.js';

import {TFrequency} from './sinks/TFrequency.js';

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

const plots = new Map();
const callbacks = {};

/*--------------------------------------------------------------------------------------------------------------------*/

const canvasEl = ref(null);

const frameScheduler = createFrameScheduler(() => renderFrame(), FRAME_INTERVAL);

let chartInstance = null;

/*--------------------------------------------------------------------------------------------------------------------*/
/* FUNCTIONS                                                                                                          */
/*--------------------------------------------------------------------------------------------------------------------*/

const getCssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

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

    const datasets = [];

    for(const variable of props.variables1)
    {
        const plot = plots.get(variable);

        if(plot && props.enabled[variable])
        {
            datasets.push(plot.update(width, startFreq, state.samp_rate));
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    chartInstance.data.datasets = datasets;

    chartInstance.update('none');

    /*----------------------------------------------------------------------------------------------------------------*/
};

/*--------------------------------------------------------------------------------------------------------------------*/

const renderFrame = () => {

    if(chartInstance.chartArea)
    {
        updatePlot();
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

            plots.clear();
            frameScheduler.request();
        }

        /*------------------------------------------------------------------------------------------------------------*/

        if(spectrumData.length === 0 || !props.enabled[variable])
        {
            return;
        }

        let plot = plots.get(variable);

        if(!plot)
        {
            plot = new TFrequency(variable);

            plots.set(variable, plot);
        }

        if(plot.push(spectrumData))
        {
            frameScheduler.request();
        }

        /*------------------------------------------------------------------------------------------------------------*/
    };
}

/*--------------------------------------------------------------------------------------------------------------------*/

watch(() => [props.enabled, props.options], () => {

    for(const [variable, plot] of plots)
    {
        if(!props.enabled[variable])
        {
            plot.clear();
        }
    }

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
        type: 'line',
        data: {
            labels: [],
            datasets: []
        },
        options: {
            animation: false,
            parsing: false,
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

    frameScheduler.request();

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

    frameScheduler.cancel();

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
