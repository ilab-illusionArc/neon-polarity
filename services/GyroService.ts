export class GyroService {
  private enabled: boolean = false;
  private baselineBeta: number = 0;
  private baselineGamma: number = 0;
  private currentBeta: number = 0;
  private currentGamma: number = 0;
  
  // Smoothing (Low-pass filter)
  private smoothX: number = 0;
  private smoothY: number = 0;
  private smoothingFactor: number = 0.12;
  private deadzone: number = 0.08;

  constructor() {}

  async requestPermission(): Promise<boolean> {
    if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
      try {
        const response = await (DeviceOrientationEvent as any).requestPermission();
        return response === 'granted';
      } catch (e) {
        console.error("Gyro permission failed", e);
        return false;
      }
    }
    return true; // Non-iOS devices usually don't need permission
  }

  start() {
    if (this.enabled) return;
    this.enabled = true;
    window.addEventListener('deviceorientation', this.handleOrientation);
    this.calibrate();
  }

  stop() {
    this.enabled = false;
    window.removeEventListener('deviceorientation', this.handleOrientation);
  }

  calibrate() {
    // Set current orientation as zero-point
    this.baselineBeta = this.currentBeta;
    this.baselineGamma = this.currentGamma;
    this.smoothX = 0;
    this.smoothY = 0;
  }

  private handleOrientation = (event: DeviceOrientationEvent) => {
    // Portrait assumptions for the raw mapping
    this.currentBeta = event.beta || 0;   // X-axis tilt (-180 to 180) - usually up/down
    this.currentGamma = event.gamma || 0; // Y-axis tilt (-90 to 90) - usually left/right
  };

  getValue(options: { sensitivity: number, invertX: boolean, invertY: boolean }) {
    if (!this.enabled) return { x: 0, y: 0 };

    // Calculate delta from calibration
    let rawDeltaX = (this.currentGamma - this.baselineGamma);
    let rawDeltaY = (this.currentBeta - this.baselineBeta);

    // Normalize landscape mapping if needed
    const orientation = window.screen.orientation ? window.screen.orientation.angle : window.orientation || 0;
    let dx = rawDeltaX;
    let dy = rawDeltaY;

    if (orientation === 90) {
        dx = -rawDeltaY;
        dy = rawDeltaX;
    } else if (orientation === -90 || orientation === 270) {
        dx = rawDeltaY;
        dy = -rawDeltaX;
    }

    // Map degrees to -1..1 range approximately (Max tilt expected ~30 degrees)
    const MAX_TILT = 30;
    
    let targetX = (dx / MAX_TILT) * options.sensitivity;
    let targetY = (dy / MAX_TILT) * options.sensitivity;

    // Apply Inversion
    if (options.invertX) targetX *= -1;
    if (options.invertY) targetY *= -1;

    // Apply Deadzone
    if (Math.abs(targetX) < this.deadzone) targetX = 0;
    if (Math.abs(targetY) < this.deadzone) targetY = 0;

    // Apply low-pass smoothing
    this.smoothX += (targetX - this.smoothX) * this.smoothingFactor;
    this.smoothY += (targetY - this.smoothY) * this.smoothingFactor;

    // Clamp
    return {
        x: Math.max(-1, Math.min(1, this.smoothX)),
        y: Math.max(-1, Math.min(1, -this.smoothY)) // Invert Y so tilt forward (positive beta) moves down (negative moveY)
    };
  }
}

export const gyroService = new GyroService();