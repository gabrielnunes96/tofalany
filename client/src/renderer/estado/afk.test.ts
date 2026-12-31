import { describe, expect, it } from 'vitest';
import type { TransmissaoDto } from '@tofalando/shared';
import { assistindoTransmissao, controlesAoTrocar, deveIrParaAfk } from './afk';

const agora = 1_000_000_000;
const base = { afk: { canalId: 9, minutos: 15 }, minhaVoz: 3, ociosoSegundos: 15 * 60, ultimaFalaMs: agora - 15 * 60_000, agora, camera: false, tela: false, assistindo: false };

describe('afk-assistindo-transmissao: quem assiste uma transmissão não vai para a AFK', () => {
  it('CA-1/CA-3: assistindo, parado e calado pelo tempo (até 60 min) não vai', () => {
    expect(deveIrParaAfk({ ...base, assistindo: true })).toBe(false);
    expect(deveIrParaAfk({ ...base, assistindo: true, ociosoSegundos: 60 * 60, ultimaFalaMs: agora - 60 * 60_000 })).toBe(false);
  });
  it('CA-4/CA-6: deixou de assistir (ou não assiste) com o tempo já passado: vai, sem zerar a contagem', () => {
    expect(deveIrParaAfk({ ...base, assistindo: false, ociosoSegundos: 60 * 60, ultimaFalaMs: agora - 60 * 60_000 })).toBe(true);
  });

  const euId = 2;
  const transmissao = (t: Partial<TransmissaoDto>): TransmissaoDto => ({ canalVozId: 3, usuarioId: 7, qualidade: '720p30', espectadores: [euId], ...t });
  it('RN-2: transmissão de outra pessoa, na minha sala, comigo entre os espectadores', () => {
    expect(assistindoTransmissao([transmissao({})], 3, euId)).toBe(true);
    expect(assistindoTransmissao([transmissao({ usuarioId: 8, espectadores: [] }), transmissao({})], 3, euId)).toBe(true);
  });
  it('CA-5/RN-3: sem transmissão de tela (câmeras não têm espectadores) ou sem eu na lista: não assiste', () => {
    expect(assistindoTransmissao([], 3, euId)).toBe(false);
    expect(assistindoTransmissao([transmissao({ espectadores: [9] })], 3, euId)).toBe(false);
  });
  it('bordas: minha própria transmissão, outra sala, servidor antigo, fora da voz ou sem saber quem sou: não assiste', () => {
    expect(assistindoTransmissao([transmissao({ usuarioId: euId })], 3, euId)).toBe(false);
    expect(assistindoTransmissao([transmissao({ canalVozId: 4 })], 3, euId)).toBe(false);
    expect(assistindoTransmissao([transmissao({ espectadores: undefined })], 3, euId)).toBe(false);
    expect(assistindoTransmissao([transmissao({})], null, euId)).toBe(false);
    expect(assistindoTransmissao([transmissao({})], 3, undefined)).toBe(false);
  });
});

describe('deveIrParaAfk (mover-e-afk RN-7, RN-8)', () => {
  it('CA-9: parado e calado pelo tempo escolhido vai (sozinho também, D-3)', () => {
    expect(deveIrParaAfk(base)).toBe(true);
  });
  it('CA-11: mexendo no teclado ou no mouse não vai', () => {
    expect(deveIrParaAfk({ ...base, ociosoSegundos: 15 * 60 - 1 })).toBe(false);
  });
  it('CA-11: falou há pouco não vai', () => {
    expect(deveIrParaAfk({ ...base, ultimaFalaMs: agora - 60_000 })).toBe(false);
  });
  it('CA-10: com câmera ou transmitindo a tela não vai', () => {
    expect(deveIrParaAfk({ ...base, camera: true })).toBe(false);
    expect(deveIrParaAfk({ ...base, tela: true })).toBe(false);
  });
  it('CA-13: sem AFK configurada, fora da voz ou já na AFK não vai (nem sai)', () => {
    expect(deveIrParaAfk({ ...base, afk: null })).toBe(false);
    expect(deveIrParaAfk({ ...base, minhaVoz: null })).toBe(false);
    expect(deveIrParaAfk({ ...base, minhaVoz: 9 })).toBe(false);
  });
  it('respeita os minutos escolhidos', () => {
    expect(deveIrParaAfk({ ...base, afk: { canalId: 9, minutos: 5 }, ociosoSegundos: 5 * 60, ultimaFalaMs: agora - 5 * 60_000 })).toBe(true);
    expect(deveIrParaAfk({ ...base, afk: { canalId: 9, minutos: 30 } })).toBe(false);
  });
});

describe('controlesAoTrocar (mover-e-afk RN-9, RN-15)', () => {
  const aberto = { mudo: false, surdo: false, camera: true };
  it('CA-12: indo para a AFK fica mudo e sem câmera, guardando o mudo de antes', () => {
    expect(controlesAoTrocar(aberto, null, true)).toEqual({ controles: { mudo: true, surdo: false, camera: false }, mudoAntes: false });
  });
  it('CA-18: microfone ligado antes da AFK volta ligado na sala seguinte', () => {
    const naAfk = controlesAoTrocar(aberto, null, true);
    expect(controlesAoTrocar(naAfk.controles, naAfk.mudoAntes, false)).toEqual({ controles: { mudo: false, surdo: false, camera: false }, mudoAntes: null });
  });
  it('CA-18: mutada antes da AFK volta mutada', () => {
    const naAfk = controlesAoTrocar({ ...aberto, mudo: true }, null, true);
    expect(naAfk.mudoAntes).toBe(true);
    expect(controlesAoTrocar(naAfk.controles, naAfk.mudoAntes, false).controles.mudo).toBe(true);
  });
  it('de uma AFK para outra (a AFK mudou) não perde o mudo de antes', () => {
    expect(controlesAoTrocar({ mudo: true, camera: false }, false, true).mudoAntes).toBe(false);
  });
  it('CA-7: troca comum (mover) não mexe em mudo nem câmera', () => {
    const r = controlesAoTrocar(aberto, null, false);
    expect(r.controles).toBe(aberto);
    expect(r.mudoAntes).toBeNull();
  });
});
