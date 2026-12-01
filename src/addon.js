/*--------------------------------------------------------------------------------------------------------------------*/

import FrequencySink from './controls/FrequencySink.vue';
import WaterfallSink from './controls/WaterfallSink.vue';
import ConstellationSink from './controls/ConstellationSink.vue';

/*--------------------------------------------------------------------------------------------------------------------*/

export default {

    /*----------------------------------------------------------------------------------------------------------------*/

    init(DEFAULT_GLOBALS, addon, addonName)
    {
    },

    /*----------------------------------------------------------------------------------------------------------------*/

    start(addon, addonName)
    {
        /*------------------------------------------------------------------------------------------------------------*/

        addon.registerControl(
            addonName,
            'frequency-sink-control',
            'Frequency Sink',
            'stream',
            [
                {
                    type: 'string',
                    name: 'x-axis-label',
                    label: 'X axis label',
                    defaultValue: 'Frequency [MHz]'
                },
                {
                    type: 'string',
                    name: 'y-axis-label',
                    label: 'Y axis label',
                    defaultValue: 'Power'
                },
                {
                    type: 'number',
                    name: 'y-min',
                    label: 'Y min',
                    defaultValue: -150.0
                },
                {
                    type: 'number',
                    name: 'y-max',
                    label: 'Y max',
                    defaultValue: +10.0
                }
            ],
            FrequencySink
        );

        /*------------------------------------------------------------------------------------------------------------*/

        addon.registerControl(
            addonName,
            'waterfall-sink-control',
            'Waterfall Sink',
            'stream',
            [
                {
                    type: 'string',
                    name: 'x-axis-label',
                    label: 'X axis label',
                    defaultValue: 'Frequency [MHz]'
                },
                {
                    type: 'string',
                    name: 'y-axis-label',
                    label: 'Y axis label',
                    defaultValue: 'Time'
                },
                {
                    type: 'number',
                    name: 'y-min',
                    label: 'Y min',
                    defaultValue: -150.0
                },
                {
                    type: 'number',
                    name: 'y-max',
                    label: 'Y max',
                    defaultValue: +10.0
                }
            ],
            WaterfallSink
        );

        /*------------------------------------------------------------------------------------------------------------*/

        addon.registerControl(
            addonName,
            'constellation-sink-control',
            'Constellation Sink',
            'stream',
            [
                {
                    type: 'string',
                    name: 'x-axis-label',
                    label: 'X axis label',
                    defaultValue: 'In-phase (I)'
                },
                {
                    type: 'string',
                    name: 'y-axis-label',
                    label: 'Y axis label',
                    defaultValue: 'Quadrature (Q)'
                },
                {
                    type: 'number',
                    name: 'x-min',
                    label: 'X min',
                    defaultValue: -2.0
                },
                {
                    type: 'number',
                    name: 'x-max',
                    label: 'X max',
                    defaultValue: +2.0
                },
                {
                    type: 'number',
                    name: 'y-min',
                    label: 'Y min',
                    defaultValue: -2.0
                },
                {
                    type: 'number',
                    name: 'y-max',
                    label: 'Y max',
                    defaultValue: +2.0
                },
                {
                    type: 'number',
                    name: 'num-points',
                    label: 'Number of points (1–65536)',
                    defaultValue: 1024
                }
            ],
            ConstellationSink
        );

        /*------------------------------------------------------------------------------------------------------------*/
    },

    /*----------------------------------------------------------------------------------------------------------------*/

    stop(addon, addonName)
    {
    }

    /*----------------------------------------------------------------------------------------------------------------*/
}

/*--------------------------------------------------------------------------------------------------------------------*/
