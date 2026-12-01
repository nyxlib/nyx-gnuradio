/*--------------------------------------------------------------------------------------------------------------------*/

export class TConstellation
{
    /*----------------------------------------------------------------------------------------------------------------*/

    constructor(capacity)
    {
        this.capacity = 0;
        this.samples = new Float32Array(0);
        this.clear();
        this.resize(capacity);
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    clear()
    {
        this.head = 0;
        this.length = 0;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    resize(capacity)
    {
        if(!Number.isSafeInteger(capacity) || capacity < 1)
        {
            throw new RangeError('Point capacity must be a positive integer');
        }

        if(capacity === this.capacity)
        {
            return;
        }

        /*------------------------------------------------------------------------------------------------------------*/

        const samples = new Float32Array(capacity * 2);
        const length = Math.min(this.length, capacity);
        const start = this.length - length;

        for(let i = 0; i < length; i++)
        {
            const index = (this.head + start + i) % this.capacity;

            samples[i * 2 + 0] = this.samples[index * 2 + 0];
            samples[i * 2 + 1] = this.samples[index * 2 + 1];
        }

        /*------------------------------------------------------------------------------------------------------------*/

        this.capacity = capacity;
        this.samples = samples;
        this.head = 0;
        this.length = length;
    }

    /*----------------------------------------------------------------------------------------------------------------*/

    push(source)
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
