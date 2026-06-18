const CAUSE_LABELS = {
  atfm: 'ATFM',
  weather: 'Meteo',
  rotation: 'Rotation precedente',
  airlineHandling: 'Compagnie / handling',
  airportCongestion: 'Aeroport',
  technical: 'Technique',
  crew: 'Equipage',
  unknown: 'Inconnue',
};

const COMPLETENESS_LABELS = {
  schedule: 'Schedule',
  aircraftRegistration: 'Aircraft registration',
  adsbTrack: 'ADS-B track',
  previousRotations: 'Previous rotations',
  weather: 'Weather context',
  atfmContext: 'ATFM context',
};

function inferDataCompleteness(analysis) {
  if (analysis?.analysisRun?.dataCompleteness) {
    return analysis.analysisRun.dataCompleteness;
  }

  return {
    schedule: Boolean(analysis?.targetFlight?.id),
    aircraftRegistration: Boolean(analysis?.aircraft?.registration),
    adsbTrack: Boolean(analysis?.track?.available),
    previousRotations: Boolean(analysis?.summary?.chainRows?.length > 1),
    weather: Boolean(analysis?.contexts?.weatherContext?.available),
    atfmContext: Boolean(analysis?.contexts?.atfmContext?.available),
  };
}

export function buildFlightAnalysisVm(analysis, trackedFlight = null) {
  const summary = analysis?.summary ?? {};
  const causeScores = analysis?.attribution?.causeScores ?? {};
  const dataCompleteness = inferDataCompleteness(analysis);
  const fallbackFlight = trackedFlight ?? {};
  const targetFlight = analysis?.targetFlight ?? fallbackFlight;
  const waitingForAnalysis = !analysis;
  const warnings = waitingForAnalysis
    ? ['analysis_pending_or_not_persisted_yet']
    : summary.warnings ?? [];

  return {
    headline:
      summary.headline
      ?? `Flight ${targetFlight?.flightNumber ?? 'UNKNOWN'} ${targetFlight?.origin ?? 'UNK'} -> ${targetFlight?.destination ?? 'UNK'}`,
    delayRiskLabel: summary.delayRiskLabel ?? (waitingForAnalysis ? 'analyse en attente' : 'indetermine'),
    delayRangeLabel: summary.delayRangeLabel ?? '+0 a +0 min',
    immediateCauseLabel:
      summary.immediateCauseLabel
      ?? (waitingForAnalysis ? 'analyse en cours ou non encore hydratee dans cette session' : 'donnees publiques encore insuffisantes'),
    rootCauseLabel:
      summary.rootCauseLabel
      ?? (waitingForAnalysis ? 'aucun verdict exploitable tant que le snapshot d analyse manque' : 'niveau de preuve trop faible'),
    evidenceLabel: `Niveau de preuve ${summary.evidenceLabel ?? analysis?.verdict?.evidenceLevel ?? (waitingForAnalysis ? '?' : 'E')}`,
    chainRows: summary.chainRows ?? [],
    warnings,
    canRefresh: true,
    causeScoreRows: Object.entries(CAUSE_LABELS).map(([key, label]) => ({
      key,
      label,
      value: Number(causeScores[key]) || 0,
      percentLabel: `${Math.round((Number(causeScores[key]) || 0) * 100)}%`,
    })),
    dataCompletenessRows: Object.entries(COMPLETENESS_LABELS).map(([key, label]) => ({
      key,
      label,
      available: Boolean(dataCompleteness[key]),
    })),
    verdictCode: analysis?.verdict?.code ?? (waitingForAnalysis ? 'PENDING' : 'UNKNOWN'),
    debugJson: JSON.stringify(analysis ?? {}, null, 2),
  };
}

export function useFlightAnalysisVm(analysis, trackedFlight = null) {
  return buildFlightAnalysisVm(analysis, trackedFlight);
}
