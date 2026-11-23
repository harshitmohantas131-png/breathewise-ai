/**
 * CADR (Clean Air Delivery Rate) and ACH (Air Changes per Hour) Calculation Utility
 *
 * Provides mathematically rigorous, unit-consistent formulas for evaluating
 * air purifier sizing across Imperial (CFM, ft³) and Metric (m³/h, m³) units.
 *
 * STANDARDS REFERENCE:
 * - AHAM AC-1 (Association of Home Appliance Manufacturers): Standard for Performance of Household Electric Air Cleaners.
 * - US EPA: Guide to Air Cleaners in the Home (EPA 402-F-08-004).
 */

/** Conversion constant: 1 CFM (cubic feet per minute) = 1.69901 m³/h (cubic meters per hour) */
export const CFM_TO_M3H = 1.6990107955;

/** Conversion constant: 1 m³/h = 0.588578 CFM */
export const M3H_TO_CFM = 1 / CFM_TO_M3H;

/**
 * Converts Clean Air Delivery Rate from CFM to m³/h.
 */
export function convertCfmToM3h(cfm: number): number {
  if (cfm < 0 || isNaN(cfm) || !isFinite(cfm)) return 0;
  return Number((cfm * CFM_TO_M3H).toFixed(2));
}

/**
 * Converts Clean Air Delivery Rate from m³/h to CFM.
 */
export function convertM3hToCfm(m3h: number): number {
  if (m3h < 0 || isNaN(m3h) || !isFinite(m3h)) return 0;
  return Number((m3h * M3H_TO_CFM).toFixed(2));
}

export interface ImperialAchParams {
  cadrCfm: number;
  roomAreaSqFt: number;
  ceilingHeightFt?: number; // default: 8.5 ft (typical residential ceiling)
}

/**
 * Calculates Air Changes per Hour (ACH) using Imperial units:
 * ACH = (CADR [CFM] * 60 minutes/hr) / Room Volume [cu ft]
 * where Room Volume = roomAreaSqFt * ceilingHeightFt.
 */
export function calculateAchImperial({
  cadrCfm,
  roomAreaSqFt,
  ceilingHeightFt = 8.5,
}: ImperialAchParams): {
  ach: number;
  roomVolumeCuFt: number;
  cadrCfm: number;
} {
  if (cadrCfm <= 0 || roomAreaSqFt <= 0 || ceilingHeightFt <= 0) {
    return { ach: 0, roomVolumeCuFt: 0, cadrCfm: 0 };
  }

  const roomVolumeCuFt = roomAreaSqFt * ceilingHeightFt;
  const ach = (cadrCfm * 60) / roomVolumeCuFt;

  return {
    ach: Number(ach.toFixed(2)),
    roomVolumeCuFt: Number(roomVolumeCuFt.toFixed(1)),
    cadrCfm,
  };
}

export interface MetricAchParams {
  cadrM3h: number;
  roomAreaM2: number;
  ceilingHeightM?: number; // default: 2.6 m (typical residential ceiling)
}

/**
 * Calculates Air Changes per Hour (ACH) using Metric units:
 * ACH = CADR [m³/h] / Room Volume [m³]
 * where Room Volume = roomAreaM2 * ceilingHeightM.
 */
export function calculateAchMetric({
  cadrM3h,
  roomAreaM2,
  ceilingHeightM = 2.6,
}: MetricAchParams): {
  ach: number;
  roomVolumeM3: number;
  cadrM3h: number;
} {
  if (cadrM3h <= 0 || roomAreaM2 <= 0 || ceilingHeightM <= 0) {
    return { ach: 0, roomVolumeM3: 0, cadrM3h: 0 };
  }

  const roomVolumeM3 = roomAreaM2 * ceilingHeightM;
  const ach = cadrM3h / roomVolumeM3;

  return {
    ach: Number(ach.toFixed(2)),
    roomVolumeM3: Number(roomVolumeM3.toFixed(2)),
    cadrM3h,
  };
}

export interface RequiredCadrParams {
  roomAreaSqFt: number;
  ceilingHeightFt?: number;
  targetAch?: number; // default: 4.5 ACH (practical target for elevated pollution)
}

/**
 * Estimates required CADR (both CFM and m³/h) to achieve a target ACH in a room.
 * Required CADR [CFM] = (Room Volume [cu ft] * targetAch) / 60
 */
export function estimateRequiredCadr({
  roomAreaSqFt,
  ceilingHeightFt = 8.5,
  targetAch = 4.5,
}: RequiredCadrParams): {
  requiredCadrCfm: number;
  requiredCadrM3h: number;
  roomVolumeCuFt: number;
  targetAch: number;
} {
  if (roomAreaSqFt <= 0 || ceilingHeightFt <= 0 || targetAch <= 0) {
    return {
      requiredCadrCfm: 0,
      requiredCadrM3h: 0,
      roomVolumeCuFt: 0,
      targetAch: 0,
    };
  }

  const roomVolumeCuFt = roomAreaSqFt * ceilingHeightFt;
  const requiredCadrCfm = (roomVolumeCuFt * targetAch) / 60;
  const requiredCadrM3h = convertCfmToM3h(requiredCadrCfm);

  return {
    requiredCadrCfm: Number(requiredCadrCfm.toFixed(1)),
    requiredCadrM3h: Number(requiredCadrM3h.toFixed(1)),
    roomVolumeCuFt: Number(roomVolumeCuFt.toFixed(1)),
    targetAch,
  };
}
