/*--------------------------------------------------------------------------------------------------------------------*/

export const createFrameScheduler = (render, interval) => {

    /*----------------------------------------------------------------------------------------------------------------*/

    let frameId = null;
    let timerId = null;
    let frameTime = -Infinity;
    let cancelled = false;

    /*----------------------------------------------------------------------------------------------------------------*/

    const flush = () => {

        frameId = null;

        const time = performance.now();

        if(time - frameTime < interval)
        {
            request();

            return;
        }

        frameTime = time;

        render();
    };

    /*----------------------------------------------------------------------------------------------------------------*/

    const schedule = () => {

        timerId = null;
        frameId = requestAnimationFrame(flush);
    };

    /*----------------------------------------------------------------------------------------------------------------*/

    const request = () => {

        if(cancelled || frameId !== null || timerId !== null)
        {
            return;
        }

        const delay = frameTime + interval - performance.now();

        if(delay > 0.0)
        {
            timerId = setTimeout(schedule, delay);
        }
        else
        {
            schedule();
        }
    };

    /*----------------------------------------------------------------------------------------------------------------*/

    const cancel = () => {

        cancelled = true;

        if(frameId !== null)
        {
            cancelAnimationFrame(frameId);
            frameId = null;
        }

        if(timerId !== null)
        {
            clearTimeout(timerId);
            timerId = null;
        }
    };

    /*----------------------------------------------------------------------------------------------------------------*/

    return {request, cancel};
};

/*--------------------------------------------------------------------------------------------------------------------*/
