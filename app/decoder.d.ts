declare module "degen-meshopt" {
  export const MeshoptDecoder: {
    supported: boolean
    ready: Promise<void>
    decodeGltfBufferAsync: (
      count: number,
      size: number,
      source: Uint8Array,
      mode: string,
      filter: string,
    ) => Promise<Uint8Array>
  }
}
