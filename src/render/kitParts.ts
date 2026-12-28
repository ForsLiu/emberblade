// The files the built page fetches apart (scripts/build/kits.mjs writes this one anew in the build); in dev and in the unit tests there are none. `tries`: how often it has failed.
export default [] as ((tries: number) => Promise<unknown>)[];
