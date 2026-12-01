/*--------------------------------------------------------------------------------------------------------------------*/

export class TConstellation
{
    /*----------------------------------------------------------------------------------------------------------------*/

    constructor(capacity)
    {
        this.capacity = capacity;
        this.samples = new Float32Array(capacity * 2);
        this.times = new Float64Array(capacity);
        this.clear();
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    clear()
    {
        this.head = 0;
        this.length = 0;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    push(source, time)
    {
        if(source.length % 2 !== 0)
        {
            return false;
        }

        let added = false;

        for(let i = Math.max(0, source.length - this.capacity * 2); i < source.length; i += 2)
        {
            const real = source[i + 0];
            const imag = source[i + 1];

            if(!Number.isFinite(real) || !Number.isFinite(imag))
            {
                continue;
            }

            const index = (this.head + this.length) % this.capacity;

            this.samples[index * 2 + 0] = real;
            this.samples[index * 2 + 1] = imag;
            this.times[index] = time;

            if(this.length < this.capacity)
            {
                this.length++;
            }
            else
            {
                this.head = (this.head + 1) % this.capacity;
            }

            added = true;
        }

        return added;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    expire(time, persistence)
    {
        while(this.length > 0 && this.times[this.head] + persistence <= time)
        {
            this.head = (this.head + 1) % this.capacity;
            this.length--;
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    nextExpiry(persistence)
    {
        return this.length > 0 ? this.times[this.head] + persistence : Infinity;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    draw(context, bounds, options)
    {
        const {left, top, width, height} = bounds;
        const {xMin, xMax, yMin, yMax, size} = options;
        const xScale = width / (xMax - xMin);
        const yScale = height / (yMax - yMin);

        for(let i = 0; i < this.length; i++)
        {
            const index = (this.head + i) % this.capacity;
            const real = this.samples[index * 2 + 0];
            const imag = this.samples[index * 2 + 1];

            if(real < xMin || real > xMax || imag < yMin || imag > yMax)
            {
                continue;
            }

            const x = left + (real - xMin) * xScale;
            const y = top + height - (imag - yMin) * yScale;

            context.fillRect(x - size / 2.0, y - size / 2.0, size, size);
        }
    }

    /*----------------------------------------------------------------------------------------------------------------*/
}

/*--------------------------------------------------------------------------------------------------------------------*/
