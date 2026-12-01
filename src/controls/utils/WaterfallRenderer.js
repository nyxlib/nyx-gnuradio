/*--------------------------------------------------------------------------------------------------------------------*/

import {accumulateMax, reduceMax} from './Spectrum.js';

/*--------------------------------------------------------------------------------------------------------------------*/

const colorMapJet = Array.from({length: 256}, (_, i) => {

    const t = i / 255.0;

    return [
        Math.round(255.0 * Math.max(Math.min(1.5 - Math.abs(4.0 * t - 3.0), 1.0), 0.0)),
        Math.round(255.0 * Math.max(Math.min(1.5 - Math.abs(4.0 * t - 2.0), 1.0), 0.0)),
        Math.round(255.0 * Math.max(Math.min(1.5 - Math.abs(4.0 * t - 1.0), 1.0), 0.0)),
    ];
});

/*--------------------------------------------------------------------------------------------------------------------*/

export class WaterfallRenderer {

    constructor(length)
    {
        this.canvas = document.createElement('canvas');
        this.context = this.canvas.getContext('2d');
        this.canvas.height = length;
        this.lines = Array.from({length}, () => ({first: 0, last: 0, version: -1}));
        this.maximum = new Float32Array(0);
        this.reduced = new Float32Array(0);
        this.image = null;
        this.min = null;
        this.max = null;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    reset()
    {
        for(const line of this.lines)
        {
            line.version = -1;
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    resize(width, size, min, max)
    {
        if(this.canvas.width !== width || this.maximum.length !== size || this.min !== min || this.max !== max)
        {
            this.canvas.width = width;
            this.maximum = new Float32Array(size);
            this.reduced = new Float32Array(width);
            this.image = this.context.createImageData(width, 1);
            this.min = min;
            this.max = max;

            this.reset();
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    update(history, first, last, index)
    {
        const line = this.lines[index];

        let version = 0;

        for(let bucket = Math.max(0, first); bucket <= last; bucket++)
        {
            version = Math.max(version, history.versions[bucket % history.length]);
        }

        if(line.first === first && line.last === last && line.version === version)
        {
            return;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        this.maximum.fill(-Infinity);

        for(let bucket = Math.max(0, first); bucket <= last; bucket++)
        {
            accumulateMax(this.maximum, history.rows[bucket % history.length]);
        }

        /*------------------------------------------------------------------------------------------------------------*/

        reduceMax(this.maximum, this.reduced);

        for(let x = 0; x < this.reduced.length; x++)
        {
            const value = this.reduced[x];
            const color = Math.round(Math.max(0.0, Math.min(1.0, (value - this.min) / (this.max - this.min))) * 255.0);
            const [r, g, b] = colorMapJet[color];
            const i = x * 4;

            this.image.data[i + 0] = r;
            this.image.data[i + 1] = g;
            this.image.data[i + 2] = b;
            this.image.data[i + 3] = 255;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        this.context.putImageData(this.image, 0, index);

        line.first = first;
        line.last = last;
        line.version = version;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    draw(context, history, bounds, min, max)
    {
        const {left, top, width, height} = bounds;

        if(width <= 0 || height <= 0 || !Number.isFinite(min) || !Number.isFinite(max) || max <= min)
        {
            return;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        this.resize(width, history.rows[0].length, min, max);

        const count = Math.min(history.length, height);
        const start = history.bucket - history.length + 1;

        context.imageSmoothingEnabled = false;

        for(let y = 0; y < count; y++)
        {
            // Every covered time bucket contributes, including when several lines share a pixel.

            const first = start + Math.floor(y * history.length / count);
            const last = start + Math.ceil((y + 1) * history.length / count) - 1;
            const index = ((first % history.length) + history.length) % history.length;
            const y1 = top + Math.round(y * height / count);
            const y2 = top + Math.round((y + 1) * height / count);

            this.update(history, first, last, index);

            context.drawImage(this.canvas, 0, index, width, 1, left, y1, width, y2 - y1);
        }
    }
}

/*--------------------------------------------------------------------------------------------------------------------*/
