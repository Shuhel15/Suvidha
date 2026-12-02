//Design - 1

// "use client";

// import { useEffect, useRef } from "react";

// export default function SuvidhaWebGL() {
//   const canvasRef = useRef<HTMLCanvasElement>(null);

//   useEffect(() => {
//     const canvasElement = canvasRef.current!;

//     if (!canvasElement) {
//       console.error("Canvas element not found.");
//       return;
//     }

//     const context = canvasElement.getContext("webgl", {
//       alpha: false,
//       antialias: true,
//     });

//     if (!context) {
//       console.error("WebGL is not supported by this browser.");
//       return;
//     }

//     const gl: WebGLRenderingContext = context;
//     let animationId = 0;

//     const vertexSource = `
//       attribute vec2 position;
//       varying vec2 uv;

//       void main() {
//         uv = position * 0.5 + 0.5;
//         gl_Position = vec4(position, 0.0, 1.0);
//       }
//     `;

//     const fragmentSource = `
//       precision highp float;

//       varying vec2 uv;

//       uniform float uTime;
//       uniform vec2 uResolution;
//       uniform vec2 uMouse;

//       float hash(vec2 p) {
//         return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
//       }

//       float noise(vec2 p) {
//         vec2 i = floor(p);
//         vec2 f = fract(p);
//         f = f * f * (3.0 - 2.0 * f);

//         return mix(
//           mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
//           mix(
//             hash(i + vec2(0.0, 1.0)),
//             hash(i + vec2(1.0, 1.0)),
//             f.x
//           ),
//           f.y
//         );
//       }

//       float lineDistance(vec2 p, float offset, float phase) {
//         float curve =
//           offset
//           + 0.11 * sin(p.x * 3.2 + phase)
//           + 0.035 * sin(p.x * 7.0 - phase * 0.7);

//         return abs(p.y - curve);
//       }

//       float route(vec2 p, float offset, float phase) {
//         float d = lineDistance(p, offset, phase);
//         return exp(-d * 75.0);
//       }

//       float movingLight(
//         vec2 p,
//         float offset,
//         float phase,
//         float speed
//       ) {
//         float x = fract(uTime * speed + phase * 0.15);

//         float y =
//           offset
//           + 0.11 * sin(x * 3.2 * 6.2831 + phase)
//           + 0.035 * sin(x * 7.0 * 6.2831 - phase * 0.7);

//         vec2 lightPos = vec2(x * 2.0 - 1.0, y);
//         float d = length((p - lightPos) * vec2(1.0, 1.4));

//         return exp(-d * 65.0);
//       }

//       float pulseRing(vec2 p, vec2 center, float t) {
//         float d = length((p - center) * vec2(1.0, 1.4));
//         float radius = fract(t) * 0.12;

//         return exp(-abs(d - radius) * 150.0)
//           * (1.0 - fract(t));
//       }

//       void main() {
//         vec2 p = uv;

//         vec2 aspect = vec2(
//           uResolution.x / uResolution.y,
//           1.0
//         );

//         vec2 pos = (p - 0.5) * aspect;
//         float t = uTime;

//         vec3 color = vec3(0.961, 0.922, 0.816);

//         float redGlow = exp(
//           -length(pos - vec2(-0.48, 0.18)) * 3.0
//         );

//         float goldGlow = exp(
//           -length(pos - vec2(0.50, -0.22)) * 2.7
//         );

//         color += vec3(0.035, 0.008, 0.003) * redGlow;
//         color += vec3(0.025, 0.016, 0.002) * goldGlow;

//         float grain = noise(uv * 250.0) * 0.012;
//         color += vec3(grain);

//         // Flowing service routes
//         for (float i = 0.0; i < 5.0; i++) {
//           float offset = -0.32 + i * 0.16;
//           float phase = i * 1.15 + 0.4;

//           float routeGlow = route(pos, offset, phase);

//           color += vec3(0.65, 0.40, 0.15)
//             * routeGlow * 0.12;

//           float light = movingLight(
//             pos,
//             offset,
//             phase,
//             0.035 + i * 0.006
//           );

//           color += vec3(0.72, 0.35, 0.08)
//             * light * 0.75;
//         }

//         // Floating particles
//         for (float i = 0.0; i < 65.0; i++) {
//           float x = hash(vec2(i, 1.0));
//           float y = hash(vec2(i, 2.0));

//           float speed = 0.025 + hash(vec2(i, 3.0)) * 0.045;

//           vec2 particle = vec2(
//             x + sin(t * speed + i) * 0.012,
//             mod(y + t * speed * 0.5, 1.0)
//           );

//           vec2 diff = p - particle;

//           float mouseInfluence = exp(
//             -length((particle - uMouse) * aspect) * 5.0
//           );

//           particle += normalize(diff + vec2(0.0001))
//             * mouseInfluence * 0.012;

//           float d = length((p - particle) * aspect);
//           float size = 0.0015 + hash(vec2(i, 4.0)) * 0.0025;

//           float dotValue = 1.0 - smoothstep(
//             size,
//             size * 2.0,
//             d
//           );

//           float red = step(0.76, hash(vec2(i, 5.0)));

//           vec3 particleColor = mix(
//             vec3(0.72, 0.52, 0.23),
//             vec3(0.69, 0.07, 0.15),
//             red
//           );

//           color += particleColor * dotValue * 0.55;
//         }

//         // Location nodes
//         for (float i = 0.0; i < 9.0; i++) {
//           vec2 center = vec2(
//             0.08 + hash(vec2(i, 10.0)) * 0.84,
//             0.10 + hash(vec2(i, 11.0)) * 0.80
//           );

//           float d = length((p - center) * aspect);

//           float nodeGlow = exp(-d * 35.0);
//           float node = 1.0 - smoothstep(0.002, 0.004, d);

//           float ring = pulseRing(
//             p,
//             center,
//             t * 0.35 + i * 0.22
//           );

//           vec3 nodeColor = i < 3.0
//             ? vec3(0.69, 0.07, 0.15)
//             : vec3(0.72, 0.49, 0.14);

//           color += nodeColor * nodeGlow * 0.11;
//           color += nodeColor * ring * 0.35;
//           color += nodeColor * node * 0.65;
//         }

//         // Cursor glow
//         float cursor = exp(
//           -length((p - uMouse) * aspect) * 9.0
//         );

//         color += vec3(0.025, 0.009, 0.002)
//           * cursor * 0.12;

//         float vignette = 1.0 - smoothstep(
//           0.35,
//           1.05,
//           length(pos)
//         );

//         color *= 0.94 + vignette * 0.06;

//         gl_FragColor = vec4(color, 1.0);
//       }
//     `;

//     let program: WebGLProgram | null = null;
//     let buffer: WebGLBuffer | null = null;

//     try {
//       function compileShader(type: number, source: string): WebGLShader {
//         const shader = gl.createShader(type);

//         if (!shader) {
//           throw new Error("Shader creation failed");
//         }

//         gl.shaderSource(shader, source);
//         gl.compileShader(shader);

//         if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
//           const error = gl.getShaderInfoLog(shader);
//           gl.deleteShader(shader);

//           throw new Error(error || "Shader compilation failed");
//         }

//         return shader;
//       }

//       program = gl.createProgram();

//       if (!program) {
//         throw new Error("WebGL program creation failed");
//       }

//       const vertexShader = compileShader(gl.VERTEX_SHADER, vertexSource);

//       const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragmentSource);

//       gl.attachShader(program, vertexShader);
//       gl.attachShader(program, fragmentShader);
//       gl.linkProgram(program);

//       gl.deleteShader(vertexShader);
//       gl.deleteShader(fragmentShader);

//       if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
//         throw new Error(
//           gl.getProgramInfoLog(program) || "Program linking failed",
//         );
//       }

//       gl.useProgram(program);

//       const vertices = new Float32Array([
//         -1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1,
//       ]);

//       buffer = gl.createBuffer();

//       if (!buffer) {
//         throw new Error("Buffer creation failed");
//       }

//       gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
//       gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

//       const position = gl.getAttribLocation(program, "position");

//       if (position < 0) {
//         throw new Error("Position attribute not found");
//       }

//       gl.enableVertexAttribArray(position);
//       gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

//       const timeLocation = gl.getUniformLocation(program, "uTime");
//       const resolutionLocation = gl.getUniformLocation(program, "uResolution");
//       const mouseLocation = gl.getUniformLocation(program, "uMouse");

//       if (
//         timeLocation === null ||
//         resolutionLocation === null ||
//         mouseLocation === null
//       ) {
//         throw new Error("Required WebGL uniform not found");
//       }

//       let mouseX = 0.5;
//       let mouseY = 0.5;
//       let lastTime = 0;
//       let elapsed = 0;

//       function resize() {
//         const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

//         const width = Math.max(1, Math.round(canvasElement.clientWidth * dpr));

//         const height = Math.max(
//           1,
//           Math.round(canvasElement.clientHeight * dpr),
//         );

//         if (canvasElement.width !== width || canvasElement.height !== height) {
//           canvasElement.width = width;
//           canvasElement.height = height;

//           gl.viewport(0, 0, width, height);
//           gl.uniform2f(resolutionLocation, width, height);
//         }
//       }

//       function handleMouseMove(event: MouseEvent) {
//         const rect = canvasElement.getBoundingClientRect();

//         if (!rect.width || !rect.height) return;

//         mouseX = (event.clientX - rect.left) / rect.width;
//         mouseY = 1.0 - (event.clientY - rect.top) / rect.height;
//       }

//       function animate(now: number) {
//         resize();

//         if (lastTime !== 0) {
//           elapsed += Math.min(now - lastTime, 50) / 1000;
//         }

//         lastTime = now;

//         gl.uniform1f(timeLocation, elapsed);
//         gl.uniform2f(mouseLocation, mouseX, mouseY);
//         gl.drawArrays(gl.TRIANGLES, 0, 6);

//         animationId = requestAnimationFrame(animate);
//       }

//       canvasElement.addEventListener("mousemove", handleMouseMove);

//       animationId = requestAnimationFrame(animate);

//       return () => {
//         cancelAnimationFrame(animationId);

//         canvasElement.removeEventListener("mousemove", handleMouseMove);

//         if (buffer) {
//           gl.deleteBuffer(buffer);
//         }

//         if (program) {
//           gl.deleteProgram(program);
//         }
//       };
//     } catch (error) {
//       console.error("Suvidha WebGL Error:", error);

//       if (buffer) gl.deleteBuffer(buffer);
//       if (program) gl.deleteProgram(program);
//     }
//   }, []);

//   return (
//     <canvas
//       ref={canvasRef}
//       aria-hidden="true"
//       className="pointer-events-none fixed inset-0 z-0 h-full w-full"
//     />
//   );
// }

//Design 2

"use client";

import { useEffect, useRef } from "react";

export default function SuvidhaWebGL8() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
const canvas = canvasRef.current!;

if (!canvas) {
  console.error("Canvas not found");
  return;
}

const context = canvas.getContext("webgl", {
  alpha: false,
  antialias: true,
});

if (!context) {
  console.error("WebGL is not supported");
  return;
}

const gl: WebGLRenderingContext = context;

    const vertex = `
      attribute vec2 position;
      varying vec2 uv;

      void main() {
        uv=position*0.5+0.5;
        gl_Position=vec4(position,0.0,1.0);
      }
    `;

    const fragment = `
      precision highp float;

      varying vec2 uv;
      uniform float uTime;
      uniform vec2 uResolution;

      float hash(vec2 p) {
        return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
      }

      void main() {
        vec2 p=uv;
        vec2 aspect=vec2(uResolution.x/uResolution.y,1.0);
        vec2 q=(p-0.5)*aspect;

        float t=uTime;

        vec3 color=vec3(0.961,0.922,0.816);

        float redGlow=exp(-length(q-vec2(-0.45,0.1))*2.7);
        float goldGlow=exp(-length(q-vec2(0.48,-0.2))*2.8);

        color+=vec3(0.05,0.008,0.008)*redGlow;
        color+=vec3(0.035,0.022,0.003)*goldGlow;

        // Flowing curved trails
        for(float i=0.0;i<9.0;i++) {
          float offset=(i-4.0)*0.085;

          float curve=
            offset+
            0.16*sin(q.x*2.5+t*0.22+i*0.35)+
            0.045*sin(q.x*6.0-t*0.15+i);

          float d=abs(q.y-curve);

          float glow=exp(-d*45.0);
          float core=exp(-d*180.0);

          vec3 trailColor=mod(i,3.0)<1.0
            ? vec3(0.69,0.07,0.15)
            : vec3(0.72,0.49,0.14);

          color+=trailColor*glow*0.055;
          color+=trailColor*core*0.16;

          // Moving light
          float x=fract(t*(0.025+i*0.002)+i*0.13)*2.0-1.0;

          float y=
            offset+
            0.16*sin(x*2.5+t*0.22+i*0.35)+
            0.045*sin(x*6.0-t*0.15+i);

          float light=length((q-vec2(x,y))*vec2(1.0,1.4));

          color+=vec3(0.78,0.40,0.10)*exp(-light*55.0)*0.7;
        }

        // Floating particles
        for(int i=0;i<90;i++) {
          float fi=float(i);

          vec2 particle=vec2(
            hash(vec2(fi,1.0)),
            fract(hash(vec2(fi,2.0))+t*(0.018+hash(vec2(fi,3.0))*0.025))
          );

          particle.x+=sin(t*0.3+fi)*0.008;

          float d=length((p-particle)*aspect);

          float size=0.001+hash(vec2(fi,4.0))*0.002;

          float dot=1.0-smoothstep(size,size*2.0,d);

          color+=vec3(0.72,0.45,0.14)*dot*0.7;
        }

        // Ambient location pulses
        for(int i=0;i<5;i++) {
          float fi=float(i);

          vec2 center=vec2(
            -0.55+fi*0.27,
            0.18*sin(fi*1.7+t*0.12)
          );

          float d=length((q-center)*vec2(1.0,1.3));

          float pulse=fract(t*0.22+fi*0.2);

          float ring=exp(-abs(d-pulse*0.065)*150.0)*(1.0-pulse);

          float core=1.0-smoothstep(0.004,0.008,d);

          vec3 c=mod(fi,2.0)<1.0
            ? vec3(0.69,0.07,0.15)
            : vec3(0.72,0.49,0.14);

          color+=c*ring*0.3;
          color+=c*core*0.55;
        }

        float vignette=1.0-smoothstep(0.4,1.1,length(q));

        color*=0.94+vignette*0.06;

        gl_FragColor=vec4(color,1.0);
      }
    `;

    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let animationId = 0;

    try {
      function compile(type: number, source: string) {
        const shader=gl.createShader(type);
        if(!shader) throw new Error("Shader creation failed");

        gl.shaderSource(shader,source);
        gl.compileShader(shader);

        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
          const message=gl.getShaderInfoLog(shader);
          gl.deleteShader(shader);
          throw new Error(message || "Shader compilation failed");
        }

        return shader;
      }

      program=gl.createProgram();
      if(!program) throw new Error("Program creation failed");

      const vs=compile(gl.VERTEX_SHADER,vertex);
      const fs=compile(gl.FRAGMENT_SHADER,fragment);

      gl.attachShader(program,vs);
      gl.attachShader(program,fs);
      gl.linkProgram(program);

      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || "Link failed");
      }

      gl.useProgram(program);

      buffer=gl.createBuffer();
      if(!buffer) throw new Error("Buffer creation failed");

      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);

      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),
        gl.STATIC_DRAW
      );

      const position=gl.getAttribLocation(program,"position");

      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);

      const time=gl.getUniformLocation(program,"uTime");
      const resolution=gl.getUniformLocation(program,"uResolution");

      if(!time || !resolution) {
        throw new Error("Uniform not found");
      }

      let start=0;

      function animate(now: number) {
        const dpr=Math.min(window.devicePixelRatio || 1,1.5);

        const w=Math.max(1,Math.round(canvas.clientWidth*dpr));
        const h=Math.max(1,Math.round(canvas.clientHeight*dpr));

        if(canvas.width!==w || canvas.height!==h) {
          canvas.width=w;
          canvas.height=h;

          gl.viewport(0,0,w,h);
          gl.uniform2f(resolution,w,h);
        }

        if(!start) start=now;

        gl.uniform1f(time,(now-start)/1000);

        gl.drawArrays(gl.TRIANGLES,0,6);

        animationId=requestAnimationFrame(animate);
      }

      animationId=requestAnimationFrame(animate);
    } catch(error) {
      console.error("Suvidha WebGL:",error);
    }

    return () => {
      cancelAnimationFrame(animationId);
      if(buffer) gl.deleteBuffer(buffer);
      if(program) gl.deleteProgram(program);
    };
  },[]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}


