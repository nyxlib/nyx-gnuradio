/*--------------------------------------------------------------------------------------------------------------------*/

import {accumulateMax, reduceMax} from '../utils/Spectrum.js';

/*--------------------------------------------------------------------------------------------------------------------*/

export class TFrequency
{
    /*----------------------------------------------------------------------------------------------------------------*/

    constructor(label)
    {
        this.size = 0;
        this.latest = new Float32Array(0);
        this.maximum = new Float32Array(0);
        this.reduced = new Float32Array(0);
        this.pending = false;
        this.dataset = {
            label,
            data: [],
            borderWidth: 1,
        };
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    clear()
    {
        this.latest.fill(-Infinity);
        this.maximum.fill(-Infinity);
        this.dataset.data.length = 0;
        this.pending = false;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    push(source)
    {
        if(source.length === 0)
        {
            return false;
        }

        if(this.size !== source.length)
        {
            this.size = source.length;
            this.latest = new Float32Array(source.length);
            this.maximum = new Float32Array(source.length).fill(-Infinity);
        }

        this.latest.set(source);

        accumulateMax(this.maximum, source);

        this.pending = true;

        return true;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    update(width, startFreq, sampRate)
    {
        /*------------------------------------------------------------------------------------------------------------*/

        if(this.pending)
        {
            this.latest.set(this.maximum);
            this.maximum.fill(-Infinity);
            this.pending = false;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        const size = this.size;
        const length = Math.min(width, size);

        if(this.dataset.data.length !== length)
        {
            this.reduced = new Float32Array(length);
            this.dataset.data = Array.from({length}, () => ({x: 0.0, y: 0.0}));
        }

        /*------------------------------------------------------------------------------------------------------------*/

        reduceMax(this.latest, this.reduced);

        const points = this.dataset.data;
        const step = sampRate / size;

        for(let i = 0; i < length; i++)
        {
            points[i].x = startFreq + Math.floor(i * size / length) * step;
            points[i].y = Number.isFinite(this.reduced[i]) ? this.reduced[i] : null;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        return this.dataset;
    }

    /*----------------------------------------------------------------------------------------------------------------*/
}

/*--------------------------------------------------------------------------------------------------------------------*/
