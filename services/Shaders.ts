
export const TUNNEL_VERTEX = `
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const TUNNEL_FRAGMENT = `
  uniform float time;
  uniform vec3 color1;
  uniform vec3 color2;
  varying vec2 vUv;
  
  float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec2 uv = vUv;
    
    // Grid
    vec2 gridUV = uv * vec2(12.0, 4.0); 
    float distort = noise(uv * 10.0 + time * 0.5) * 0.1;
    float gridLineY = fract(gridUV.y * 5.0 + time * 0.6 + distort); 
    float gridLineX = fract(gridUV.x + sin(uv.y * 10.0 + time * 0.3) * 0.1); 

    float lineY = step(0.98, gridLineY); // Thinner
    float lineX = step(0.98, gridLineX); // Thinner
    float grid = max(lineX, lineY);
    
    // Nebula - Darker
    vec2 noiseUV = uv * vec2(4.0, 10.0);
    noiseUV.y += time * 0.2;
    float n = noise(noiseUV);
    float n2 = noise(noiseUV * 2.0 - time * 0.5);
    float nebula = n * n2;
    
    // Tech Pulse
    float tech = step(0.95, fract(uv.x * 20.0 + uv.y * 10.0 + time * 0.3)); 
    float pulse = smoothstep(0.4, 0.6, sin(uv.y * 15.0 - time * 3.0));
    
    // Mix - Much darker background
    vec3 baseColor = mix(color1, color2, uv.y) * 0.005; 
    
    // Add Elements with reduced intensity
    vec3 finalColor = baseColor;
    finalColor += color1 * grid * 0.3; // Grid lines
    finalColor += color2 * nebula * 0.08; // Nebula
    finalColor += vec3(0.5) * tech * pulse * 0.1; // Tech details

    // Fade to black
    float alpha = smoothstep(0.0, 0.2, uv.y) * smoothstep(1.0, 0.9, uv.y);
    
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export const PARTICLE_VERTEX = `
  uniform float time;
  attribute float size;
  attribute vec3 customColor;
  attribute float life;
  varying vec3 vColor;
  varying float vLife;
  
  void main() {
    vColor = customColor;
    vLife = life;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * (300.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const PARTICLE_FRAGMENT = `
  varying vec3 vColor;
  varying float vLife;
  
  void main() {
    if (vLife <= 0.0) discard;
    vec2 circ = gl_PointCoord - 0.5;
    float dist = dot(circ, circ);
    if (dist > 0.25) discard;
    float alpha = 1.0 - smoothstep(0.1, 0.25, dist);
    gl_FragColor = vec4(vColor, vLife * alpha);
  }
`;
