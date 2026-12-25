import { server } from "./server.ts"

await server().listen({host:"127.0.0.1",port:3100})
