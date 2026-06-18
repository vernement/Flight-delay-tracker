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

export function buildFlightAnalysisVm(analysis) {
  const summary = analysis?.summary ?? {};
  const causeScores = analysis?.attribution?.causeScores ?? {};
  const dataCompleteness = inferDataCompleteness(analysis);

  return {
    headline:
      summary.headline
      ?? `Flight ${analysis?.targetFlight?.flightNumber ?? 'UNKNOWN'} ${analysis?.targetFlight?.origin ?? 'UNK'} -> ${analysis?.targetFlight?.destination ?? 'UNK'}`,
    delayRiskLabel: summary.delayRiskLabel ?? 'indetermine',
    delayRangeLabel: summary.delayRangeLabel ?? '+0 a +0 min',
    immediateCauseLabel: summary.immediateCauseLabel ?? 'donnees publiques encore insuffisantes',
    rootCauseLabel: summary.rootCauseLabel ?? 'niveau de preuve trop faible',
    evidenceLabel: `Niveau de preuve ${summary.evidenceLabel ?? analysis?.verdict?.evidenceLevel ?? 'E'}`,
    chainRows: summary.chainRows ?? [],
    warnings: summary.warnings ?? [],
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
    verdictCode: analysis?.verdict?.code ?? 'UNKNOWN',
    debugJson: JSON.stringify(analysis ?? {}, null, 2),
  };
}

export function useFlightAnalysisVm(analysis) {
  return buildFlightAnalysisVm(analysis);
}
