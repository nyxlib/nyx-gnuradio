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
