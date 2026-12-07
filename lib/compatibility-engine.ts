import { DEFAULT_REFERENCE_DATA } from './seed-data';
import {
  BuilderSlotCategory,
  CaseSpecs,
  CompatibilityReferenceData,
  CoolerSpecs,
  CpuSpecs,
  GpuSpecs,
  MotherboardSpecs,
  Part,
  PsuSpecs,
  RamSpecs,
  StorageSpecs,
  StorePartItem,
} from './types';

export type RuleStatus = 'ok' | 'warning' | 'error';

export interface CompatibilityCheck {
  id: string;
  ruleName: string;
  status: RuleStatus;
  message: string;
  involvedParts: string[];
}

export interface SelectedPartsMap {
  cpu?: Part;
  motherboard?: Part;
  ram?: Part;
  gpu?: Part;
  storage: Part[];
  psu?: Part;
  case?: Part;
  cooler?: Part;
}

export interface CompatibilityReport {
  checks: CompatibilityCheck[];
  errors: CompatibilityCheck[];
  warnings: CompatibilityCheck[];
  canCheckout: boolean;
  estimatedWattage: number;
  recommendedPsuWatts: number;
}

export interface CandidateEvaluation {
  compatible: boolean;
  reasons: string[];
  warnings: string[];
}

export interface BuildCapabilities {
  performanceScore: number;
  performanceTier: string;
  estimatedWattage: number;
  recommendedPsuWatts: number;
  fpsTierLabel: string;
  estimatedFps: {
    game: string;
    fps1080p: string;
    fps1440p: string;
    fps4k: string;
  }[];
  suitability: {
    gaming: number;
    videoEditing: number;
    rendering3d: number;
    programming: number;
    officeStudy: number;
    aiMl: number;
  };
  upgradeNotes: string[];
  bottleneck: {
    hasBottleneck: boolean;
    severity: 'none' | 'mild' | 'high';
    message: string;
  };
}

function parseConnectorCount(connectorStr: string, keyword: string): number {
  const lower = connectorStr.toLowerCase();
  if (!lower.includes(keyword.toLowerCase())) return 0;
  const match = lower.match(/(\d+)\s*x/);
  return match ? parseInt(match[1], 10) : 1;
}

function psuSupportsGpuConnector(psuConnectors: string[], gpuConnector: string): boolean {
  const req = gpuConnector.toLowerCase();
  if (req.includes('16-pin') || req.includes('12vhpwr')) {
    return psuConnectors.some(
      (c) => c.toLowerCase().includes('16-pin') || c.toLowerCase().includes('12vhpwr')
    );
  }
  if (req.includes('8-pin')) {
    const needed8Pin = parseConnectorCount(gpuConnector, '8-pin');
    const available8Pin = psuConnectors.reduce(
      (sum, c) => sum + parseConnectorCount(c, '8-pin'),
      0
    );
    return available8Pin >= needed8Pin;
  }
  return true;
}

export function estimateBuildWattage(selected: SelectedPartsMap): {
  estimatedWattage: number;
  recommendedPsuWatts: number;
} {
  const cpuTdp = selected.cpu ? (selected.cpu.specs as CpuSpecs).tdp : 0;
  const gpuTdp = selected.gpu ? (selected.gpu.specs as GpuSpecs).tdp : 0;
  const gpuRecPsu = selected.gpu ? (selected.gpu.specs as GpuSpecs).recommendedPSUWatts : 0;

  // Base platform draw: motherboard (~45W), RAM (~10W), storage (~8W each), cooler/fans (~20W)
  let otherWatts = 0;
  if (selected.motherboard) otherWatts += 45;
  if (selected.ram) otherWatts += 10;
  if (selected.storage.length > 0) otherWatts += selected.storage.length * 8;
  if (selected.cooler) {
    const coolerSpecs = selected.cooler.specs as CoolerSpecs;
    otherWatts += coolerSpecs.type === 'AIO' ? 22 : 10;
  } else if (selected.cpu) {
    otherWatts += 8;
  }
  if (selected.case) otherWatts += 15;

  const estimatedWattage = cpuTdp + gpuTdp + otherWatts;
  const withHeadroom = Math.ceil((estimatedWattage * 1.3) / 50) * 50;
  const recommendedPsuWatts =
    estimatedWattage === 0 ? 0 : Math.max(450, withHeadroom, gpuRecPsu);

  return { estimatedWattage, recommendedPsuWatts };
}

export function evaluateCompatibility(
  selected: SelectedPartsMap,
  referenceData: CompatibilityReferenceData = DEFAULT_REFERENCE_DATA
): CompatibilityReport {
  const checks: CompatibilityCheck[] = [];
  const { estimatedWattage, recommendedPsuWatts } = estimateBuildWattage(selected);

  const cpu = selected.cpu;
  const mobo = selected.motherboard;
  const ram = selected.ram;
  const gpu = selected.gpu;
  const psu = selected.psu;
  const pcCase = selected.case;
  const cooler = selected.cooler;
  const storage = selected.storage || [];

  const cpuSpecs = cpu ? (cpu.specs as CpuSpecs) : null;
  const moboSpecs = mobo ? (mobo.specs as MotherboardSpecs) : null;
  const ramSpecs = ram ? (ram.specs as RamSpecs) : null;
  const gpuSpecs = gpu ? (gpu.specs as GpuSpecs) : null;
  const psuSpecs = psu ? (psu.specs as PsuSpecs) : null;
  const caseSpecs = pcCase ? (pcCase.specs as CaseSpecs) : null;
  const coolerSpecs = cooler ? (cooler.specs as CoolerSpecs) : null;

  // 1. CPU <-> Motherboard (Socket + Chipset Generation)
  if (cpu && mobo && cpuSpecs && moboSpecs) {
    if (cpuSpecs.socket !== moboSpecs.socket) {
      checks.push({
        id: 'cpu-mobo-socket',
        ruleName: 'CPU & Motherboard Socket',
        status: 'error',
        message: `Socket mismatch: ${cpuSpecs.socket} CPU cannot fit ${moboSpecs.socket} motherboard`,
        involvedParts: [cpu.id, mobo.id],
      });
    } else {
      const supportedGens = referenceData.chipsetGenerations[moboSpecs.chipset];
      if (supportedGens && !supportedGens.includes(cpuSpecs.generation)) {
        checks.push({
          id: 'cpu-mobo-chipset',
          ruleName: 'CPU Generation & Chipset',
          status: 'error',
          message: `Chipset ${moboSpecs.chipset} does not support ${cpuSpecs.generation} (${cpu.model})`,
          involvedParts: [cpu.id, mobo.id],
        });
      } else {
        checks.push({
          id: 'cpu-mobo-socket',
          ruleName: 'CPU & Motherboard',
          status: 'ok',
          message: `Socket ${cpuSpecs.socket} and ${moboSpecs.chipset} chipset match ${cpuSpecs.generation}`,
          involvedParts: [cpu.id, mobo.id],
        });
      }
    }
  }

  // 2. Motherboard <-> RAM (Type, Slots, Max Capacity)
  if (mobo && ram && moboSpecs && ramSpecs) {
    if (moboSpecs.ramType !== ramSpecs.type) {
      checks.push({
        id: 'mobo-ram-type',
        ruleName: 'Motherboard & RAM Type',
        status: 'error',
        message: `Memory mismatch: ${ramSpecs.type} RAM is incompatible with ${moboSpecs.ramType} motherboard`,
        involvedParts: [mobo.id, ram.id],
      });
    } else if (ramSpecs.kitCount > moboSpecs.ramSlots) {
      checks.push({
        id: 'mobo-ram-slots',
        ruleName: 'RAM Slot Count',
        status: 'error',
        message: `Too many RAM sticks: kit has ${ramSpecs.kitCount} sticks, motherboard has ${moboSpecs.ramSlots} slots`,
        involvedParts: [mobo.id, ram.id],
      });
    } else if (ramSpecs.capacityGB > moboSpecs.maxRam) {
      checks.push({
        id: 'mobo-ram-capacity',
        ruleName: 'RAM Max Capacity',
        status: 'error',
        message: `Capacity exceeded: ${ramSpecs.capacityGB}GB exceeds motherboard limit of ${moboSpecs.maxRam}GB`,
        involvedParts: [mobo.id, ram.id],
      });
    } else {
      checks.push({
        id: 'mobo-ram-ok',
        ruleName: 'Motherboard & Memory',
        status: 'ok',
        message: `${ramSpecs.capacityGB}GB ${ramSpecs.type} (${ramSpecs.kitCount}/${moboSpecs.ramSlots} slots) fits cleanly`,
        involvedParts: [mobo.id, ram.id],
      });
    }
  }

  // 3. Motherboard <-> Case (Form Factor)
  if (mobo && pcCase && moboSpecs && caseSpecs) {
    if (!caseSpecs.formFactorSupport.includes(moboSpecs.formFactor)) {
      checks.push({
        id: 'mobo-case-form',
        ruleName: 'Motherboard & Case Size',
        status: 'error',
        message: `Form factor mismatch: ${moboSpecs.formFactor} board does not fit case (supports ${caseSpecs.formFactorSupport.join(', ')})`,
        involvedParts: [mobo.id, pcCase.id],
      });
    } else {
      checks.push({
        id: 'mobo-case-form',
        ruleName: 'Motherboard & Case Size',
        status: 'ok',
        message: `${moboSpecs.formFactor} motherboard fits inside ${pcCase.model}`,
        involvedParts: [mobo.id, pcCase.id],
      });
    }
  }

  // 4. GPU <-> Case (Length Clearance)
  if (gpu && pcCase && gpuSpecs && caseSpecs) {
    if (gpuSpecs.lengthMM > caseSpecs.maxGPULengthMM) {
      checks.push({
        id: 'gpu-case-length',
        ruleName: 'GPU Clearance',
        status: 'error',
        message: `GPU too long: ${gpuSpecs.lengthMM}mm exceeds ${pcCase.model} max clearance of ${caseSpecs.maxGPULengthMM}mm`,
        involvedParts: [gpu.id, pcCase.id],
      });
    } else {
      checks.push({
        id: 'gpu-case-length',
        ruleName: 'GPU Clearance',
        status: 'ok',
        message: `${gpuSpecs.lengthMM}mm GPU clears case limit (${caseSpecs.maxGPULengthMM}mm max)`,
        involvedParts: [gpu.id, pcCase.id],
      });
    }
  }

  // 5. Cooler <-> CPU (Socket + TDP Rating)
  if (cooler && cpu && coolerSpecs && cpuSpecs) {
    if (!coolerSpecs.supportedSockets.includes(cpuSpecs.socket)) {
      checks.push({
        id: 'cooler-cpu-socket',
        ruleName: 'Cooler & CPU Socket',
        status: 'error',
        message: `Cooler mount mismatch: ${cooler.model} does not support ${cpuSpecs.socket}`,
        involvedParts: [cooler.id, cpu.id],
      });
    } else if (coolerSpecs.tdpRating < cpuSpecs.tdp) {
      checks.push({
        id: 'cooler-cpu-tdp',
        ruleName: 'Cooler Thermal Capacity',
        status: 'error',
        message: `Insufficient cooling: ${coolerSpecs.tdpRating}W cooler cannot handle ${cpuSpecs.tdp}W CPU TDP`,
        involvedParts: [cooler.id, cpu.id],
      });
    } else {
      checks.push({
        id: 'cooler-cpu-ok',
        ruleName: 'Cooler & CPU',
        status: 'ok',
        message: `${cooler.model} (${coolerSpecs.tdpRating}W rating) cools ${cpu.model} (${cpuSpecs.tdp}W TDP)`,
        involvedParts: [cooler.id, cpu.id],
      });
    }
  }

  // 6. Cooler <-> Case (Air Height or AIO Radiator Support)
  if (cooler && pcCase && coolerSpecs && caseSpecs) {
    if (coolerSpecs.type === 'air') {
      if (coolerSpecs.heightMM > caseSpecs.maxCoolerHeightMM) {
        checks.push({
          id: 'cooler-case-height',
          ruleName: 'Air Cooler Clearance',
          status: 'error',
          message: `Cooler too tall: ${coolerSpecs.heightMM}mm exceeds case limit of ${caseSpecs.maxCoolerHeightMM}mm`,
          involvedParts: [cooler.id, pcCase.id],
        });
      } else {
        checks.push({
          id: 'cooler-case-height',
          ruleName: 'Air Cooler Clearance',
          status: 'ok',
          message: `${coolerSpecs.heightMM}mm air cooler fits inside ${caseSpecs.maxCoolerHeightMM}mm clearance`,
          involvedParts: [cooler.id, pcCase.id],
        });
      }
    } else {
      const supportedRads = caseSpecs.supportedRadiatorSizesMM || [];
      if (coolerSpecs.radiatorSize > 0 && !supportedRads.includes(coolerSpecs.radiatorSize)) {
        checks.push({
          id: 'cooler-case-rad',
          ruleName: 'AIO Radiator Clearance',
          status: 'error',
          message: `${coolerSpecs.radiatorSize}mm radiator is not supported by ${pcCase.model} (supports ${supportedRads.join('mm, ')}mm)`,
          involvedParts: [cooler.id, pcCase.id],
        });
      } else {
        checks.push({
          id: 'cooler-case-rad',
          ruleName: 'AIO Radiator Clearance',
          status: 'ok',
          message: `${coolerSpecs.radiatorSize}mm radiator mounts cleanly in ${pcCase.model}`,
          involvedParts: [cooler.id, pcCase.id],
        });
      }
    }
  }

  // 7. PSU Wattage (+30% headroom) & GPU Power Connectors
  if (psu && psuSpecs) {
    const requiredWithHeadroom = Math.ceil(estimatedWattage * 1.3);
    if (estimatedWattage > 0 && psuSpecs.wattage < requiredWithHeadroom) {
      checks.push({
        id: 'psu-wattage',
        ruleName: 'Power Supply Capacity',
        status: 'error',
        message: `PSU underpowered: ${psuSpecs.wattage}W is below ${requiredWithHeadroom}W required (estimated ${estimatedWattage}W + 30% headroom)`,
        involvedParts: [psu.id, ...(cpu ? [cpu.id] : []), ...(gpu ? [gpu.id] : [])],
      });
    } else if (gpu && gpuSpecs && psuSpecs.wattage < gpuSpecs.recommendedPSUWatts) {
      checks.push({
        id: 'psu-gpu-rec',
        ruleName: 'Power Supply Recommendation',
        status: 'warning',
        message: `${psuSpecs.wattage}W meets 30% headroom, but ${gpu.model} recommends at least ${gpuSpecs.recommendedPSUWatts}W`,
        involvedParts: [psu.id, gpu.id],
      });
    } else {
      checks.push({
        id: 'psu-wattage',
        ruleName: 'Power Supply Capacity',
        status: 'ok',
        message: `${psuSpecs.wattage}W (${psuSpecs.efficiencyRating}) comfortably covers ~${estimatedWattage}W load with 30%+ headroom`,
        involvedParts: [psu.id],
      });
    }

    if (gpu && gpuSpecs) {
      if (!psuSupportsGpuConnector(psuSpecs.connectors, gpuSpecs.powerConnectors)) {
        checks.push({
          id: 'psu-gpu-connector',
          ruleName: 'GPU Power Connectors',
          status: 'error',
          message: `Missing GPU cable: ${gpu.model} needs ${gpuSpecs.powerConnectors}, PSU provides ${psuSpecs.connectors.join(', ')}`,
          involvedParts: [psu.id, gpu.id],
        });
      } else {
        checks.push({
          id: 'psu-gpu-connector',
          ruleName: 'GPU Power Connectors',
          status: 'ok',
          message: `PSU supplies required ${gpuSpecs.powerConnectors} cable for ${gpu.model}`,
          involvedParts: [psu.id, gpu.id],
        });
      }
    }
  }

  // 8. Storage <-> Motherboard (M.2 NVMe & SATA Ports)
  if (mobo && moboSpecs && storage.length > 0) {
    const nvmeDrives = storage.filter((d) => (d.specs as StorageSpecs).type === 'NVMe');
    const sataDrives = storage.filter((d) => (d.specs as StorageSpecs).type !== 'NVMe');

    if (nvmeDrives.length > moboSpecs.m2Slots) {
      checks.push({
        id: 'storage-m2',
        ruleName: 'M.2 NVMe Slots',
        status: 'error',
        message: `Too many NVMe drives: ${nvmeDrives.length} selected, motherboard has ${moboSpecs.m2Slots} M.2 slots`,
        involvedParts: [mobo.id, ...nvmeDrives.map((d) => d.id)],
      });
    } else if (nvmeDrives.length > 0) {
      checks.push({
        id: 'storage-m2',
        ruleName: 'M.2 NVMe Slots',
        status: 'ok',
        message: `Using ${nvmeDrives.length} of ${moboSpecs.m2Slots} M.2 slots`,
        involvedParts: [mobo.id, ...nvmeDrives.map((d) => d.id)],
      });
    }

    if (sataDrives.length > moboSpecs.sataPorts) {
      checks.push({
        id: 'storage-sata',
        ruleName: 'SATA Drive Ports',
        status: 'error',
        message: `Too many SATA drives: ${sataDrives.length} selected, motherboard has ${moboSpecs.sataPorts} SATA ports`,
        involvedParts: [mobo.id, ...sataDrives.map((d) => d.id)],
      });
    } else if (sataDrives.length > 0) {
      checks.push({
        id: 'storage-sata',
        ruleName: 'SATA Drive Ports',
        status: 'ok',
        message: `Using ${sataDrives.length} of ${moboSpecs.sataPorts} SATA ports`,
        involvedParts: [mobo.id, ...sataDrives.map((d) => d.id)],
      });
    }
  }

  // 9. Warning: No iGPU and no discrete GPU selected
  if (cpu && cpuSpecs && !cpuSpecs.integratedGPU && !gpu) {
    checks.push({
      id: 'cpu-no-igpu-warning',
      ruleName: 'Display Output',
      status: 'warning',
      message: `${cpu.model} has no integrated graphics — add a discrete GPU for video output`,
      involvedParts: [cpu.id],
    });
  }

  // 10. Warning: CPU does not include stock cooler and no cooler selected
  if (cpu && cpuSpecs && !cpuSpecs.includesCooler && !cooler) {
    checks.push({
      id: 'cpu-no-cooler-warning',
      ruleName: 'CPU Cooling',
      status: 'warning',
      message: `${cpu.model} does not include a box cooler — add a compatible CPU cooler`,
      involvedParts: [cpu.id],
    });
  }

  const errors = checks.filter((c) => c.status === 'error');
  const warnings = checks.filter((c) => c.status === 'warning');

  return {
    checks,
    errors,
    warnings,
    canCheckout: errors.length === 0,
    estimatedWattage,
    recommendedPsuWatts,
  };
}

export function evaluatePartCandidate(
  currentSelected: SelectedPartsMap,
  slot: BuilderSlotCategory,
  candidate: Part,
  referenceData: CompatibilityReferenceData = DEFAULT_REFERENCE_DATA
): CandidateEvaluation {
  const nextSelected: SelectedPartsMap = {
    ...currentSelected,
    storage: [...(currentSelected.storage || [])],
  };

  if (slot === 'storage') {
    nextSelected.storage = [...nextSelected.storage, candidate];
  } else {
    nextSelected[slot] = candidate;
  }

  const report = evaluateCompatibility(nextSelected, referenceData);
  const relevantErrors = report.errors.filter(
    (e) => e.involvedParts.includes(candidate.id) || slot === 'psu' || slot === 'storage'
  );
  const relevantWarnings = report.warnings.filter((w) =>
    w.involvedParts.includes(candidate.id)
  );

  return {
    compatible: relevantErrors.length === 0,
    reasons: relevantErrors.map((e) => e.message),
    warnings: relevantWarnings.map((w) => w.message),
  };
}

export function calculateBuildCapabilities(
  selected: SelectedPartsMap,
  referenceData: CompatibilityReferenceData = DEFAULT_REFERENCE_DATA
): BuildCapabilities {
  const { estimatedWattage, recommendedPsuWatts } = estimateBuildWattage(selected);

  const cpuSpecs = selected.cpu ? (selected.cpu.specs as CpuSpecs) : null;
  const gpuSpecs = selected.gpu ? (selected.gpu.specs as GpuSpecs) : null;
  const moboSpecs = selected.motherboard ? (selected.motherboard.specs as MotherboardSpecs) : null;
  const ramSpecs = selected.ram ? (selected.ram.specs as RamSpecs) : null;

  const cpuScore = cpuSpecs?.benchmarkScore ?? 0;
  const gpuScore = gpuSpecs?.benchmarkScore ?? (cpuSpecs?.integratedGPU ? 18 : 0);
  const ramGb = ramSpecs?.capacityGB ?? 0;
  const vramGb = gpuSpecs?.vramGB ?? 0;

  let performanceScore = 0;
  if (cpuSpecs && gpuSpecs) {
    performanceScore = Math.round(cpuScore * 0.42 + gpuScore * 0.58);
  } else if (cpuSpecs) {
    performanceScore = Math.round(cpuScore * 0.55 + (cpuSpecs.integratedGPU ? 10 : 0));
  } else if (gpuSpecs) {
    performanceScore = Math.round(gpuScore * 0.6);
  }

  const performanceTier =
    performanceScore >= 85
      ? 'Flagship 4K & Studio'
      : performanceScore >= 68
        ? '1440p High-Refresh & Creator'
        : performanceScore >= 48
          ? '1080p Gaming & Dev'
          : performanceScore >= 25
            ? 'Everyday Study & Office'
            : 'Incomplete Configuration';

  const matchedTier =
    referenceData.gpuFpsTiers.find(
      (t) => gpuScore >= t.minBenchmark && gpuScore <= t.maxBenchmark
    ) || referenceData.gpuFpsTiers[0];

  const clampRating = (val: number) => Math.max(1, Math.min(5, Math.round(val * 2) / 2));

  const gaming =
    gpuScore === 0
      ? 1
      : clampRating((gpuScore * 0.72 + cpuScore * 0.28) / 19);
  const videoEditing = clampRating(
    (cpuScore * 0.48 + gpuScore * 0.32 + Math.min(ramGb, 64) * 0.35) / 20
  );
  const rendering3d = clampRating(
    (gpuScore * 0.55 + cpuScore * 0.35 + Math.min(vramGb, 24) * 0.7) / 20
  );
  const programming = clampRating(
    (cpuScore * 0.65 + Math.min(ramGb, 64) * 0.55 + (selected.storage.length > 0 ? 10 : 0)) / 19
  );
  const officeStudy = clampRating(
    (cpuScore * 0.5 + Math.min(ramGb, 32) * 0.8 + (selected.storage.length > 0 ? 18 : 0)) / 15
  );
  const aiMl =
    vramGb >= 24
      ? 5
      : vramGb >= 16
        ? 4.5
        : vramGb >= 12
          ? 3.5
          : vramGb >= 8
            ? 2.5
            : 1.5;

  // Upgrade path notes
  const upgradeNotes: string[] = [];
  if (moboSpecs) {
    if (moboSpecs.socket === 'AM5') {
      upgradeNotes.push('AM5 platform supports drop-in future Ryzen CPU upgrades.');
    } else if (moboSpecs.socket === 'AM4') {
      upgradeNotes.push('AM4 is a mature value platform; future CPU upgrades are limited to Ryzen 5000 series.');
    } else if (moboSpecs.socket === 'LGA1700') {
      upgradeNotes.push('LGA1700 supports up to Intel 14th Gen Core i9 processors.');
    }

    if (ramSpecs) {
      const freeSlots = Math.max(0, moboSpecs.ramSlots - ramSpecs.kitCount);
      upgradeNotes.push(
        freeSlots > 0
          ? `${freeSlots} free RAM slot${freeSlots > 1 ? 's' : ''} open for future memory expansion (up to ${moboSpecs.maxRam}GB).`
          : `All ${moboSpecs.ramSlots} RAM slots populated.`
      );
    }

    const usedM2 = selected.storage.filter((s) => (s.specs as StorageSpecs).type === 'NVMe').length;
    const freeM2 = Math.max(0, moboSpecs.m2Slots - usedM2);
    if (freeM2 > 0) {
      upgradeNotes.push(`${freeM2} free M.2 NVMe slot${freeM2 > 1 ? 's' : ''} available for extra SSDs.`);
    }
  }
  if (selected.psu) {
    const psuW = (selected.psu.specs as PsuSpecs).wattage;
    const spareW = psuW - estimatedWattage;
    if (spareW >= 250) {
      upgradeNotes.push(`${psuW}W PSU leaves ~${spareW}W headroom for a higher-tier GPU later.`);
    }
  }
  if (cpuSpecs?.integratedGPU && !gpuSpecs) {
    upgradeNotes.push('Running on integrated graphics — open PCIe x16 slot ready for a discrete GPU upgrade.');
  }

  // Bottleneck check
  let bottleneck: BuildCapabilities['bottleneck'] = {
    hasBottleneck: false,
    severity: 'none',
    message: 'Balanced CPU & GPU pairing.',
  };

  if (cpuSpecs && gpuSpecs) {
    const gpuAhead = gpuScore - cpuScore;
    const cpuAhead = cpuScore - gpuScore;
    if (gpuAhead >= 26) {
      bottleneck = {
        hasBottleneck: true,
        severity: 'high',
        message: `CPU bottleneck risk: ${selected.cpu?.model} may hold back ${selected.gpu?.model} in 1080p CPU-bound games.`,
      };
    } else if (gpuAhead >= 18) {
      bottleneck = {
        hasBottleneck: true,
        severity: 'mild',
        message: `Mild CPU limitation at 1080p; pairing works well at 1440p/4K GPU-heavy workloads.`,
      };
    } else if (cpuAhead >= 34) {
      bottleneck = {
        hasBottleneck: true,
        severity: 'mild',
        message: `Workstation-skewed CPU: ${selected.cpu?.model} significantly outpaces ${selected.gpu?.model} for gaming.`,
      };
    }
  }

  return {
    performanceScore,
    performanceTier,
    estimatedWattage,
    recommendedPsuWatts,
    fpsTierLabel: matchedTier.tierName,
    estimatedFps: matchedTier.games,
    suitability: {
      gaming,
      videoEditing,
      rendering3d,
      programming,
      officeStudy,
      aiMl,
    },
    upgradeNotes,
    bottleneck,
  };
}

/**
 * Deterministic helper to optimize or repair a build within a target budget
 * using strictly in-stock parts from the store's inventory.
 */
export function optimizeBuildWithinBudget(
  currentSelected: SelectedPartsMap,
  storeItems: StorePartItem[],
  budgetINR: number,
  referenceData: CompatibilityReferenceData = DEFAULT_REFERENCE_DATA
): {
  optimized: SelectedPartsMap;
  totalPrice: number;
  changesMade: string[];
} {
  const inStock = storeItems.filter((i) => i.inventory.isActive && i.inventory.stockQty > 0);
  const priceMap = new Map(inStock.map((i) => [i.part.id, i.inventory.price]));

  const current: SelectedPartsMap = {
    ...currentSelected,
    storage: [...(currentSelected.storage || [])],
  };
  const changesMade: string[] = [];

  const getTotal = (sel: SelectedPartsMap) => {
    const all = [
      sel.cpu,
      sel.motherboard,
      sel.ram,
      sel.gpu,
      sel.psu,
      sel.case,
      sel.cooler,
      ...sel.storage,
    ].filter(Boolean) as Part[];
    return all.reduce((sum, p) => sum + (priceMap.get(p.id) ?? 0), 0);
  };

  // Step 1: Fill any essential missing slots with cheapest compatible in-stock option
  const requiredSlots: BuilderSlotCategory[] = [
    'cpu',
    'motherboard',
    'ram',
    'storage',
    'psu',
    'case',
  ];

  for (const slot of requiredSlots) {
    const hasPart = slot === 'storage' ? current.storage.length > 0 : Boolean(current[slot]);
    if (!hasPart) {
      const candidates = inStock
        .filter((i) => i.part.category === slot)
        .sort((a, b) => a.inventory.price - b.inventory.price);
      for (const cand of candidates) {
        const check = evaluatePartCandidate(current, slot, cand.part, referenceData);
        if (check.compatible) {
          if (slot === 'storage') {
            current.storage = [cand.part];
          } else {
            current[slot] = cand.part;
          }
          changesMade.push(`Added ${cand.part.name} to complete essential ${slot.toUpperCase()} slot`);
          break;
        }
      }
    }
  }

  // Step 2: If over budget, step down priciest flexible parts while keeping compatibility intact
  const downgradeOrder: BuilderSlotCategory[] = ['gpu', 'cooler', 'case', 'storage', 'ram', 'psu', 'cpu', 'motherboard'];
  for (let pass = 0; pass < 3 && getTotal(current) > budgetINR; pass++) {
    for (const slot of downgradeOrder) {
      if (getTotal(current) <= budgetINR) break;
      const existing = slot === 'storage' ? current.storage[0] : current[slot];
      if (!existing) continue;
      const existingPrice = priceMap.get(existing.id) ?? 0;

      // Optional cooler removal if CPU includes stock cooler
      if (slot === 'cooler' && current.cpu && (current.cpu.specs as CpuSpecs).includesCooler) {
        current.cooler = undefined;
        changesMade.push(`Removed aftermarket cooler (CPU includes box cooler)`);
        continue;
      }

      const cheaperCandidates = inStock
        .filter((i) => i.part.category === slot && i.inventory.price < existingPrice)
        .sort((a, b) => b.inventory.price - a.inventory.price); // Gentle step-down first

      for (const cand of cheaperCandidates) {
        const testMap: SelectedPartsMap = {
          ...current,
          storage: slot === 'storage' ? [cand.part] : [...current.storage],
        };
        if (slot !== 'storage') {
          testMap[slot] = cand.part;
        }
        const rep = evaluateCompatibility(testMap, referenceData);
        if (rep.canCheckout) {
          if (slot === 'storage') current.storage = [cand.part];
          else current[slot] = cand.part;
          changesMade.push(`Swapped ${existing.model} -> ${cand.part.model} to save ₹${(existingPrice - cand.inventory.price).toLocaleString('en-IN')}`);
          break;
        }
      }
    }
  }

  return {
    optimized: current,
    totalPrice: getTotal(current),
    changesMade,
  };
}

/**
 * Validates an AI-selected list of partIds against live store inventory and
 * auto-repairs compatibility issues (or missing essentials like PSU/Case/Cooler)
 * deterministically so every recommended build is 100% valid and in-stock.
 */
export function validateAndRepairBuildFromInventory(
  partIds: string[],
  storeItems: StorePartItem[],
  referenceData: CompatibilityReferenceData = DEFAULT_REFERENCE_DATA
): {
  valid: boolean;
  selected: SelectedPartsMap;
  partIds: string[];
  totalPrice: number;
  report: CompatibilityReport;
  repairsApplied: string[];
} {
  const inStockMap = new Map<string, StorePartItem>();
  for (const item of storeItems) {
    if (item.inventory.isActive && item.inventory.stockQty > 0) {
      inStockMap.set(item.part.id, item);
    }
  }

  const selected: SelectedPartsMap = { storage: [] };
  const repairsApplied: string[] = [];

  for (const id of partIds) {
    const item = inStockMap.get(id);
    if (!item) continue;
    const cat = item.part.category;
    if (cat === 'peripheral') continue;
    if (cat === 'storage') {
      if (!selected.storage.some((s) => s.id === item.part.id)) {
        selected.storage.push(item.part);
      }
    } else if (!selected[cat]) {
      selected[cat] = item.part;
    }
  }

  const inStockList = Array.from(inStockMap.values());

  // Helper to pick best compatible candidate in a category near current price or cheapest
  const pickCompatible = (slot: BuilderSlotCategory, targetPrice?: number): Part | undefined => {
    const candidates = inStockList
      .filter((i) => i.part.category === slot)
      .sort((a, b) =>
        targetPrice !== undefined
          ? Math.abs(a.inventory.price - targetPrice) - Math.abs(b.inventory.price - targetPrice)
          : a.inventory.price - b.inventory.price
      );

    for (const cand of candidates) {
      const probe: SelectedPartsMap = {
        ...selected,
        storage: slot === 'storage' ? [cand.part] : [...selected.storage],
      };
      if (slot !== 'storage') probe[slot] = cand.part;
      const rep = evaluateCompatibility(probe, referenceData);
      const hasSlotError = rep.errors.some(
        (e) => e.involvedParts.includes(cand.part.id) || slot === 'psu'
      );
      if (!hasSlotError) return cand.part;
    }
    return undefined;
  };

  // Ensure core slots exist (CPU, Motherboard, RAM, Storage, PSU, Case)
  if (!selected.cpu) {
    const c = pickCompatible('cpu');
    if (c) {
      selected.cpu = c;
      repairsApplied.push(`Added in-stock CPU ${c.model}`);
    }
  }

  // Repair motherboard if missing or socket mismatch with CPU
  let report = evaluateCompatibility(selected, referenceData);
  if (
    !selected.motherboard ||
    report.errors.some((e) => e.id.startsWith('cpu-mobo'))
  ) {
    const prevPrice = selected.motherboard ? inStockMap.get(selected.motherboard.id)?.inventory.price : undefined;
    selected.motherboard = undefined;
    // Temporarily clear RAM & Case if they might conflict with a newly matched motherboard socket/form-factor
    const savedRam = selected.ram;
    const savedCase = selected.case;
    selected.ram = undefined;
    selected.case = undefined;
    const fixedMobo = pickCompatible('motherboard', prevPrice);
    if (fixedMobo) {
      selected.motherboard = fixedMobo;
      repairsApplied.push(`Matched motherboard ${fixedMobo.model} to CPU socket`);
    }
    selected.ram = savedRam;
    selected.case = savedCase;
  }

  // Repair RAM if missing or DDR mismatch
  report = evaluateCompatibility(selected, referenceData);
  if (!selected.ram || report.errors.some((e) => e.id.startsWith('mobo-ram'))) {
    const prevPrice = selected.ram ? inStockMap.get(selected.ram.id)?.inventory.price : undefined;
    selected.ram = undefined;
    const fixedRam = pickCompatible('ram', prevPrice);
    if (fixedRam) {
      selected.ram = fixedRam;
      repairsApplied.push(`Matched ${fixedRam.model} memory to motherboard`);
    }
  }

  // Repair Storage
  if (selected.storage.length === 0) {
    const fixedSto = pickCompatible('storage');
    if (fixedSto) {
      selected.storage = [fixedSto];
      repairsApplied.push(`Added ${fixedSto.model} storage`);
    }
  }

  // Repair Case if missing or form-factor / GPU length / cooler clearance issue
  report = evaluateCompatibility(selected, referenceData);
  if (
    !selected.case ||
    report.errors.some(
      (e) => e.id === 'mobo-case-form' || e.id === 'gpu-case-length' || e.id.startsWith('cooler-case')
    )
  ) {
    const prevPrice = selected.case ? inStockMap.get(selected.case.id)?.inventory.price : undefined;
    selected.case = undefined;
    const fixedCase = pickCompatible('case', prevPrice);
    if (fixedCase) {
      selected.case = fixedCase;
      repairsApplied.push(`Matched chassis ${fixedCase.model} for board & GPU clearance`);
    }
  }

  // Repair Cooler if needed (or incompatible)
  report = evaluateCompatibility(selected, referenceData);
  if (
    report.errors.some((e) => e.id.startsWith('cooler-')) ||
    (selected.cpu && !(selected.cpu.specs as CpuSpecs).includesCooler && !selected.cooler)
  ) {
    selected.cooler = undefined;
    const fixedCooler = pickCompatible('cooler');
    if (fixedCooler) {
      selected.cooler = fixedCooler;
      repairsApplied.push(`Added compatible cooler ${fixedCooler.model}`);
    }
  }

  // Repair PSU if missing or wattage/connector error
  report = evaluateCompatibility(selected, referenceData);
  if (!selected.psu || report.errors.some((e) => e.id.startsWith('psu-'))) {
    selected.psu = undefined;
    const fixedPsu = pickCompatible('psu');
    if (fixedPsu) {
      selected.psu = fixedPsu;
      repairsApplied.push(`Upgraded PSU to ${fixedPsu.model} for safe headroom & GPU cables`);
    }
  }

  // If CPU has no iGPU and no GPU was picked, pick an entry compatible GPU if available
  if (selected.cpu && !(selected.cpu.specs as CpuSpecs).integratedGPU && !selected.gpu) {
    const fixedGpu = pickCompatible('gpu');
    if (fixedGpu) {
      selected.gpu = fixedGpu;
      repairsApplied.push(`Added ${fixedGpu.model} because CPU lacks integrated graphics`);
      // Re-verify PSU after adding GPU
      report = evaluateCompatibility(selected, referenceData);
      if (report.errors.some((e) => e.id.startsWith('psu-'))) {
        selected.psu = undefined;
        const upgradedPsu = pickCompatible('psu');
        if (upgradedPsu) selected.psu = upgradedPsu;
      }
    }
  }

  const finalReport = evaluateCompatibility(selected, referenceData);
  const finalParts = [
    selected.cpu,
    selected.motherboard,
    selected.ram,
    selected.gpu,
    ...selected.storage,
    selected.psu,
    selected.case,
    selected.cooler,
  ].filter(Boolean) as Part[];

  const totalPrice = finalParts.reduce(
    (sum, p) => sum + (inStockMap.get(p.id)?.inventory.price ?? 0),
    0
  );

  return {
    valid: finalReport.canCheckout && Boolean(selected.cpu && selected.motherboard && selected.ram && selected.psu && selected.case),
    selected,
    partIds: finalParts.map((p) => p.id),
    totalPrice,
    report: finalReport,
    repairsApplied,
  };
}
