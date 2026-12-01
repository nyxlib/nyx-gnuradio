/*--------------------------------------------------------------------------------------------------------------------*/

import {accumulateMax, reduceMax} from '../utils/Spectrum.js';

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

export class TWaterfall
{
    /*----------------------------------------------------------------------------------------------------------------*/

    constructor(length, interval)
    {
        this.length = length;
        this.interval = interval;
        this.canvas = null;
        this.context = null;
        this.lines = Array.from({length}, () => ({first: 0, last: 0, version: -1}));
        this.maximum = new Float32Array(0);
        this.reduced = new Float32Array(0);
        this.image = null;
        this.min = null;
        this.max = null;

        this.clear(0, 0.0);
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    clear(size = this.size, time = performance.now())
    {
        this.size = size;
        this.rows = Array.from({length: this.length}, () => new Float32Array(size).fill(-Infinity));
        this.latest = new Float32Array(size).fill(-Infinity);
        this.versions = new Float64Array(this.length);
        this.bucket = Math.floor(time / this.interval);
        this.version = 0;

        this.invalidate();
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    advance(time)
    {
        const bucket = Math.max(this.bucket, Math.floor(time / this.interval));

        for(let i = Math.max(this.bucket + 1, bucket - this.length + 1); i <= bucket; i++)
        {
            const index = i % this.length;

            this.rows[index].fill(-Infinity);
            this.versions[index] = ++this.version;
        }

        this.bucket = bucket;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    push(source, time)
    {
        if(source.length === 0)
        {
            return false;
        }

        if(source.length !== this.size)
        {
            this.clear(source.length, time);
        }

        const previous = this.bucket;

        this.advance(time);

        // Hold the last received spectrum between messages, without mixing it into the new bucket.

        for(let i = Math.max(previous + 1, this.bucket - this.length + 1); i < this.bucket; i++)
        {
            this.rows[i % this.length].set(this.latest);
        }

        /*------------------------------------------------------------------------------------------------------------*/

        this.latest.set(source);

        const index = this.bucket % this.length;

        accumulateMax(this.rows[index], source);

        this.versions[index] = ++this.version;

        return true;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    invalidate()
    {
        for(const line of this.lines)
        {
            line.version = -1;
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    resize(width, size, min, max)
    {
        if(!this.canvas)
        {
            this.canvas = document.createElement('canvas');
            this.context = this.canvas.getContext('2d');
            this.canvas.height = this.length;
        }

        if(this.canvas.width !== width || this.maximum.length !== size || this.min !== min || this.max !== max)
        {
            this.canvas.width = width;
            this.maximum = new Float32Array(size);
            this.reduced = new Float32Array(width);
            this.image = this.context.createImageData(width, 1);
            this.min = min;
            this.max = max;

            this.invalidate();
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    update(first, last, index)
    {
        const line = this.lines[index];

        let version = 0;

        for(let bucket = Math.max(0, first); bucket <= last; bucket++)
        {
            version = Math.max(version, this.versions[bucket % this.length]);
        }

        if(line.first === first && line.last === last && line.version === version)
        {
            return;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        this.maximum.fill(-Infinity);

        for(let bucket = Math.max(0, first); bucket <= last; bucket++)
        {
            accumulateMax(this.maximum, this.rows[bucket % this.length]);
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

    draw(context, bounds, options)
    {
        const {left, top, width, height} = bounds;
        const {min, max} = options;

        if(width <= 0 || height <= 0 || !Number.isFinite(min) || !Number.isFinite(max) || max <= min)
        {
            return;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        this.resize(width, this.size, min, max);

        const count = Math.min(this.length, height);
        const start = this.bucket - this.length + 1;

        context.imageSmoothingEnabled = false;

        for(let y = 0; y < count; y++)
        {
            // Every covered time bucket contributes, including when several lines share a pixel.

            const first = start + Math.floor(y * this.length / count);
            const last = start + Math.ceil((y + 1) * this.length / count) - 1;
            const index = ((first % this.length) + this.length) % this.length;
            const y1 = top + Math.round(y * height / count);
            const y2 = top + Math.round((y + 1) * height / count);

            this.update(first, last, index);

            context.drawImage(this.canvas, 0, index, width, 1, left, y1, width, y2 - y1);
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/
}

/*--------------------------------------------------------------------------------------------------------------------*/
