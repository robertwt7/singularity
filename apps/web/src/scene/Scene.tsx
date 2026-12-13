import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { engine } from '../engine/engine'
import { useStore } from '../store'

function Loop() {
  const { gl, camera } = useThree()
  useEffect(() => engine.attach({ gl, camera: camera as THREE.PerspectiveCamera }), [gl, camera])
  useFrame((_, delta) => engine.tick(performance.now(), delta * 1000), -1)
  return <primitive object={engine.root} />
}

function Effects() {
  const fx = useStore((s) => s.fx)
  const offset = useMemo(() => new THREE.Vector2(fx.chroma * 0.0032, fx.chroma * 0.0018), [fx.chroma])
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={fx.bloom} luminanceThreshold={0.18} luminanceSmoothing={0.35} radius={0.75} />
      <ChromaticAberration offset={offset} radialModulation modulationOffset={0.35} />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={fx.grain} />
      <Vignette darkness={fx.vignette} offset={0.28} />
    </EffectComposer>
  )
}

export function Scene() {
  return (
    <Canvas
      className="!fixed inset-0"
      dpr={[1, 2]}
      camera={{ position: [0, 0, 5], fov: 50, near: 0.1, far: 100 }}
      gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', alpha: false }}
      onCreated={({ gl }) => gl.setClearColor('#08061c')}
    >
      <Loop />
      <Effects />
    </Canvas>
  )
}
