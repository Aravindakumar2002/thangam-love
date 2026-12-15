/**
 * True while the loading screen is still up: components that normally hide themselves
 * (visible = false) stay visible for one compile pass, so no shader compiles mid-journey.
 */
export const warmup = { on: true }
