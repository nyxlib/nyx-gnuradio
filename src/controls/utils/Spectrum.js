/*--------------------------------------------------------------------------------------------------------------------*/

export const decodeFloat32 = (data) => {

    if(!data || data.byteLength % Float32Array.BYTES_PER_ELEMENT !== 0)
    {
        return new Float32Array(0);
    }

    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

    return new Float32Array(bytes.slice().buffer);
};

/*--------------------------------------------------------------------------------------------------------------------*/

export const accumulateMax = (target, source) => {

    for(let i = 0; i < source.length; i++)
    {
        if(Number.isFinite(source[i]) && source[i] > target[i])
        {
            target[i] = source[i];
        }
    }
};

/*--------------------------------------------------------------------------------------------------------------------*/

export const reduceMax = (source, target) => {

    for(let x = 0; x < target.length; x++)
    {
        const first = Math.floor(x * source.length / target.length);
        const last = Math.min(source.length, Math.ceil((x + 1) * source.length / target.length));

        let value = -Infinity;

        for(let i = first; i < last; i++)
        {
            if(source[i] > value)
            {
                value = source[i];
            }
        }

        target[x] = value;
    }
};

/*--------------------------------------------------------------------------------------------------------------------*/

export class WaterfallHistory {

    constructor(length, interval)
    {
        this.length = length;
        this.interval = interval;
        this.reset(0, 0);
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    reset(size, time)
    {
        this.rows = Array.from({length: this.length}, () => new Float32Array(size).fill(-Infinity));
        this.latest = new Float32Array(size).fill(-Infinity);
        this.versions = new Float64Array(this.length);
        this.bucket = Math.floor(time / this.interval);
        this.version = 0;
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
    }
}

/*--------------------------------------------------------------------------------------------------------------------*/
