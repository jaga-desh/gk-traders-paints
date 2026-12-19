import { DoubleSide } from 'three'
import { finishes } from '../utils/options'

export function Paint({ colour, finish = 'glossy', ...props }) {
  return <meshStandardMaterial color={colour} {...(finishes[finish] || finishes.glossy)} {...props} />
}

export function Metal({ brushed = false, ...props }) {
  return <meshStandardMaterial color="#edf0f5" metalness={0.96} roughness={brushed ? 0.32 : 0.14} {...props} />
}

export function Shadow({ y = -2.05, width = 3.5, opacity = 0.22 }) {
  return <mesh position={[0,y,-0.45]} scale={[width, width * .13, 1]} renderOrder={-2}>
    <planeGeometry />
    <shaderMaterial transparent depthWrite={false} side={DoubleSide} uniforms={{ strength: { value: opacity } }}
      vertexShader={`varying vec2 vUv;
        void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`varying vec2 vUv; uniform float strength;
        void main(){vec2 p = vUv * 2. - 1.; gl_FragColor=vec4(.19,.105,.07,strength*pow(max(0.,1.-dot(p,p)),3.));}`} />
  </mesh>
}
