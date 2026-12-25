import { MeshoptDecoder } from "degen-meshopt"
import { Canvas } from "@react-three/fiber"
import { Environment, Instance, Instances, useGLTF } from "@react-three/drei"
import { Suspense, useCallback, useEffect, useState } from "react"
import type * as THREE from "three"
import { Cover } from "./cover"

type GLTFResult = {
  nodes: {
    Core: THREE.Mesh
    Lip: THREE.Mesh
    Back: THREE.Mesh
    Face: THREE.Mesh
    Mark: THREE.Mesh
  }
  materials: {
    Edge: THREE.MeshStandardMaterial
    Silver: THREE.MeshStandardMaterial
    Enamel: THREE.MeshStandardMaterial
  }
}

function Model({ loaded }: { loaded: () => void }) {
  const { nodes, materials } = useGLTF("/coin.glb", false, false, (loader) =>
    loader.setMeshoptDecoder(MeshoptDecoder),
  ) as ReturnType<typeof useGLTF<string>> & GLTFResult
  useEffect(() => {
    loaded()
    return () => {
      for (const node of [
        nodes.Core,
        nodes.Lip,
        nodes.Back,
        nodes.Face,
        nodes.Mark,
      ]) {
        node.geometry.dispose()
      }
      for (const material of Object.values(materials)) material.dispose()
      useGLTF.clear("/coin.glb")
    }
  }, [nodes, materials, loaded])
  return (
    <group>
      <mesh geometry={nodes.Core.geometry} material={materials.Edge} />
      <mesh
        geometry={nodes.Lip.geometry}
        material={materials.Silver}
        position={[0, 0, 0.09]}
        scale={1.008}
      />
      <mesh
        geometry={nodes.Back.geometry}
        material={materials.Silver}
        position={[0, 0, -0.09]}
        scale={1.008}
      />
      <mesh
        geometry={nodes.Face.geometry}
        material={materials.Enamel}
        position={[0, 0, 0.115]}
        scale={0.945}
      />
      <mesh
        geometry={nodes.Mark.geometry}
        material={materials.Silver}
        position={[0.05, 0, 0.155]}
        scale={0.56}
      />
      <Instances limit={72} frames={1}>
        <cylinderGeometry args={[0.013, 0.013, 0.126, 6]} />
        <meshStandardMaterial
          color="#c6d7ec"
          metalness={0.85}
          roughness={0.3}
        />
        {Array.from({ length: 72 }, (_, index) => {
          const angle = (index * Math.PI) / 36
          return (
            <Instance
              key={index}
              position={[Math.cos(angle), Math.sin(angle), 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
          )
        })}
      </Instances>
    </group>
  )
}

export default function Scene() {
  const [ready, setReady] = useState(false)
  const [tilt, rotate] = useState(0)
  const loaded = useCallback(() => setReady(true), [])
  return (
    <>
      {!ready && (
        <div className="underlay">
          <Cover />
        </div>
      )}
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 4.55], fov: 29 }}
        fallback={<Cover />}
        onPointerMove={(event) =>
          rotate(
            ((event.clientX -
              event.currentTarget.getBoundingClientRect().left) /
              event.currentTarget.clientWidth -
              0.5) *
              0.36,
          )
        }
        onPointerLeave={() => rotate(0)}
      >
        <Suspense fallback={null}>
          <Environment files="/studio.hdr" environmentIntensity={1.25} />
          <directionalLight position={[-3, 5, 4]} intensity={2.4} />
          <directionalLight position={[2, -2, 3]} intensity={1.2} />
          <group rotation={[-0.2, tilt - 0.42, -0.16]}>
            <Model loaded={loaded} />
          </group>
        </Suspense>
      </Canvas>
    </>
  )
}
