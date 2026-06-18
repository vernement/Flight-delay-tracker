import assert from 'node:assert/strict';
import test from 'node:test';

import { buildFlightAnalysisVm } from '../../src/hooks/useFlightAnalysisVm.js';

const sampleAnalysis = {
  targetFlight: {
    id: 'AF1535_2026-06-16_CDG_BER',
    flightNumber: 'AF1535',
    origin: 'CDG',
    destination: 'BER',
  },
  summary: {
    headline: 'Flight AF1535 CDG -> BER',
    delayRiskLabel: 'eleve',
    delayRangeLabel: '+25 a +45 min',
    immediateCauseLabel: 'avion prevu en retard sur rotation precedente',
    rootCauseLabel: 'ATFM ou meteo sur le vol precedent',
    evidenceLabel: 'C',
    warnings: [],
    chainRows: [
      {
        flightNumber: 'AF7362',
        origin: 'CDG',
        destination: 'LYS',
        inheritedDelayLabel: 'retard herite : +0 a +0 min',
        primaryDelayLabel: 'retard primaire estime : +28 a +28 min',
        causeLabel: 'cause probable : ATFM / meteo',
      },
      {
        flightNumber: 'AF7363',
        origin: 'LYS',
        destination: 'CDG',
        inheritedDelayLabel: 'retard herite : +0 a +0 min',
        primaryDelayLabel: 'retard primaire estime : +22 a +22 min',
        causeLabel: 'cause probable : indeterminee',
      },
      {
        flightNumber: 'AF1535',
        origin: 'CDG',
        destination: 'BER',
        inheritedDelayLabel: 'retard herite prevu : +25 a +45 min',
        primaryDelayLabel: 'retard primaire estime : +0 a +10 min',
        causeLabel: 'cause probable : rotation precedente',
      },
    ],
  },
  verdict: {
    code: 'ROTATION_DOMINANT',
    evidenceLevel: 'C',
    explanation: 'La rotation precedente semble expliquer une part importante du retard.',
  },
  attribution: {
    causeScores: {
      atfm: 0.58,
      weather: 0.23,
      rotation: 0.81,
      airlineHandling: 0.18,
      airportCongestion: 0.31,
      technical: 0.06,
      crew: 0.03,
      unknown: 0.19,
    },
  },
  contexts: {
    weatherContext: { available: true },
    atfmContext: { available: true },
    airportContext: { available: true },
    comparableFlightsContext: { available: true },
  },
};

test('buildFlightAnalysisVm renders a safe, readable summary for the tracked flight view', () => {
  const vm = buildFlightAnalysisVm(sampleAnalysis);

  assert.equal(vm.headline, 'Flight AF1535 CDG -> BER');
  assert.equal(vm.delayRiskLabel, 'eleve');
  assert.equal(vm.evidenceLabel, 'Niveau de preuve C');
  assert.equal(vm.chainRows.length, 3);
  assert.equal(vm.canRefresh, true);
  assert.match(vm.immediateCauseLabel, /rotation|ATFM|meteo/i);
  assert.doesNotMatch(JSON.stringify(vm), /ment|responsable/i);
});

test('buildFlightAnalysisVm falls back to the tracked flight identity while analysis is pending', () => {
  const vm = buildFlightAnalysisVm(null, {
    id: 'user-1__AF1535_2026-06-18_BER_CDG',
    flightNumber: 'AF1535',
    origin: 'BER',
    destination: 'CDG',
  });

  assert.equal(vm.headline, 'Flight AF1535 BER -> CDG');
  assert.equal(vm.verdictCode, 'PENDING');
  assert.match(vm.immediateCauseLabel, /analyse en cours|hydratee/i);
  assert.match(vm.warnings.join(','), /analysis_pending_or_not_persisted_yet/);
});
