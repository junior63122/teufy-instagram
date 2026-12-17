import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {B, C, Etiquette, Grain, Photo, Signature, T, Titre, Voile} from './charte';
import {Ajuste, ControleVisuel} from './controle';
import {nomCourt} from '../posts/Affiches';
import type {Soiree} from '../posts/Affiches';

// Gabarits de la DA « Flash nuit » (1080×1350). Même grammaire partout :
// photo plein cadre + titre Bricolage en bas à gauche + étiquette de rubrique + signature en haut.

/** Mises en page des couvertures (19/11/2026, directeur : « tous les posts ont la même couverture (image + texte en bas),
 *  triste et monotone »). Même DA (photos de nuit, Bricolage, nuit/crème/corail, étiquette), cinq compositions qui tournent
 *  dans la grille : jamais la même deux fois de suite (src/photos.mjs, choisirMise). */
export type Mise = 'bas' | 'haut' | 'cadre' | 'bandeau' | 'centre' | 'affiche' | 'affiche-haut';
// 17/12/2026 (directeur : grille « trop sombre et triste comme DA pour une app de soirée ») : mise « affiche » = la vraie affiche
// de la soirée en héros, sur un fond fait de ses propres couleurs (affiche floutée) ; réservée aux couvertures qui ont des affiches.
// Grille du profil Instagram (relevé sur capture du 20/11/2026) : vignettes en 3:4, nombre de vues en bas à gauche (≈ 10 % de
// la hauteur), icône (carrousel, réel) en haut à droite (≈ 14 %). Rien d'important dans ces deux coins.
// 03/12/2026 (capture du directeur) : 150 px ne suffisaient pas, la date passait sous le nombre de vues (icône + chiffres jusqu'à
// ≈ 175 px du bas sur 1350) : 210 px libres.
const BAS_GRILLE = 210;

/** Couverture générique (carrousel, débat, bon plan, actu, couverture de reel). */
export const Couverture: React.FC<{photo?: string; position?: string; rubrique: string; titre: string; sous?: string; fond?: 'photo' | 'creme' | 'nuit'; grand?: string; vignettes?: string[]; glisse?: boolean; options?: string[]; mise?: Mise}> = ({photo, position, rubrique, titre, sous, fond = 'photo', grand, vignettes, glisse, options, mise = 'bas'}) => {
  // Sans photo (bon plan sur fond crème) : la composition d'origine.
  const m = (mise === 'affiche' || mise === 'affiche-haut' ? (vignettes?.length ? mise : 'bas') : photo && fond !== 'creme' ? mise : 'bas') as Mise;
  // 03/12/2026 (directeur : « met moi du crème aussi, ça fait respirer ») : la mise « cadre » est de nouveau posée sur le papier
  // crème (règle « grille toujours sombre » du 25/11 retirée : c'était une mauvaise lecture de sa remarque).
  const papier = fond === 'creme' || m === 'cadre';
  // 17/12/2026 (directeur, capture de la grille : « trop sombre et triste comme DA pour une app de soirée ») : la mise « bandeau »
  // passe sur un aplat corail (photo en haut, texte encre sur corail) ; avec le crème du « cadre », deux couvertures sur cinq sont
  // claires et colorées, et les voiles noirs des trois autres sont allégés.
  const vif = !papier && m === 'bandeau';
  const encre = papier || vif ? C.nuit : C.creme;
  // 17/12/2026 (critique de la nouvelle DA) : le crème sur corail manquait de contraste (≈ 2,9:1) : sur l'aplat corail, le mot
  // mis en avant est en corail sur un surlignage encre.
  const accent = C.corail;
  const accentFond = vif || m === 'affiche' || m === 'affiche-haut' ? C.nuit : undefined; // sur l'affiche, le corail se perdait dans les fonds orangés
  const centre = m === 'centre';
  const debat = !!options?.length;
  const long = titre.length > 50; // question de débat sur 4 lignes : photo plus courte
  const hautCadre = debat ? (long ? 280 : 460) : 480; // hauteur de la photo encadrée
  const hautBandeau = debat ? (long ? 420 : 620) : 680; // hauteur de la photo du bandeau
  const vign = vignettes?.length ? vignettes.slice(0, 3) : [];
  const affiche = m === 'affiche' || m === 'affiche-haut';
  // 17/12/2026 (critique) : la mise « affiche » alterne titre en bas et titre en haut (selon le titre), pour casser la structure
  // toujours identique de la grille ; « glisse → » retiré des couvertures (Instagram montre déjà l'icône du carrousel).
  const afficheHaut = m === 'affiche-haut'; // 17/12/2026 : mise à part (rotation de la grille), plus la parité du titre
  const petites = m === 'cadre' || m === 'bandeau';
  const pile = vign.length && !affiche ? (
    <div style={{display: 'flex', justifyContent: centre ? 'center' : 'flex-start', paddingLeft: 10}}>
      {vign.map((v, i) => (
        <Img key={i} src={staticFile(v)} style={{width: petites ? 190 : 270, height: petites ? 238 : 338, objectFit: 'cover', borderRadius: 12, border: `4px solid ${C.creme}`, marginLeft: i ? (petites ? -30 : -40) : 0, transform: `rotate(${[-5, 2, 6][i]}deg) translateY(${[10, -8, 6][i]}px)`, boxShadow: '0 18px 40px rgba(0,0,0,.5)', zIndex: 3 - i}} />
      ))}
    </div>
  ) : null;
  const texte = (
    <>
      <Etiquette style={{marginBottom: 26}} fond={papier || vif || affiche ? C.nuit : C.corail} couleur={papier || vif || affiche ? C.creme : C.nuit}>{rubrique}</Etiquette>
      <Titre taille={titre.length > 34 ? 104 : 128} lignes={debat ? 4 : 3} couleur={encre} accent={accent} accentFond={accentFond} style={centre ? {textAlign: 'center'} : undefined}>{titre}</Titre>
      {debat ? (
        <div style={{display: 'flex', flexDirection: 'column', gap: 14, marginTop: 30, textAlign: 'left'}}>
          {options!.slice(0, 2).map((o, i) => (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 18, background: papier ? '#fff' : vif ? 'rgba(244,239,230,.35)' : 'rgba(244,239,230,.12)', border: `2px solid ${encre}33`, borderRadius: 14, padding: '14px 20px'}}>
              <span style={{fontFamily: T, fontWeight: 800, fontSize: 44, color: vif ? C.nuit : C.corail, width: 40}}>{'AB'[i]}</span>
              <Ajuste max={36} style={{flex: 1, minWidth: 0, fontFamily: B, fontWeight: 700, color: encre}}>{o}</Ajuste>
            </div>
          ))}
        </div>
      ) : null}
      {sous ? <div style={{display: 'flex', justifyContent: centre ? 'center' : 'space-between', alignItems: 'baseline', gap: 24, fontFamily: B, color: encre, marginTop: 22}}><Ajuste max={36} lignes={2} interligne={1.25} style={{flex: centre ? undefined : 1, minWidth: 0, maxWidth: centre ? 760 : undefined, fontWeight: 500, opacity: 0.85, textAlign: centre ? 'center' : 'left'}}>{sous ?? ''}</Ajuste></div> : null}
    </>
  );
  return (
    <AbsoluteFill style={{background: papier ? C.papier : vif ? C.corail : C.nuit, overflow: 'hidden'}}>
      {m === 'bas' && fond === 'photo' && photo ? <><Photo src={photo} position={position} /><Voile bas={0.88} haut={0.22} /></> : null}
      {m === 'bas' && fond === 'nuit' && photo ? <><Photo src={photo} position={position} assombrir={0.42} /><Voile bas={0.88} haut={0.25} /></> : null}
      {m === 'haut' ? <><Photo src={photo!} position={position} assombrir={fond === 'nuit' ? 0.3 : 0} /><AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(11,11,15,.88) 0%, rgba(11,11,15,.7) 36%, rgba(11,11,15,0) 62%, rgba(11,11,15,0) 85%, rgba(11,11,15,.3) 100%)'}} /></> : null}
      {m === 'centre' ? <><Photo src={photo!} position={position} assombrir={0.32} /><AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(11,11,15,.45) 0%, rgba(11,11,15,.2) 45%, rgba(11,11,15,.55) 85%)'}} /></> : null}
      {affiche ? (
        <>
          <Img src={staticFile(vign[0])} style={{position: 'absolute', inset: -80, width: 'calc(100% + 160px)', height: 'calc(100% + 160px)', objectFit: 'cover', filter: 'blur(50px) saturate(1.6) brightness(1.05)'}} />
          {/* 17/12/2026 (critique) : une affiche sombre donnait un fond sombre, et le bas redevenait noir. Voile coloré (corail vers
              violet) pour réchauffer, et bas moins noir. */}
          <AbsoluteFill style={{background: `linear-gradient(160deg, ${C.corail} 0%, #8B3DFF 100%)`, mixBlendMode: 'soft-light', opacity: 0.75}} />
          <AbsoluteFill style={{background: afficheHaut ? 'linear-gradient(180deg, rgba(11,11,15,.62) 0%, rgba(11,11,15,.5) 30%, rgba(11,11,15,0) 48%, rgba(11,11,15,.1) 100%)' : 'linear-gradient(180deg, rgba(11,11,15,.2) 0%, rgba(11,11,15,0) 30%, rgba(11,11,15,.1) 55%, rgba(11,11,15,.6) 82%, rgba(11,11,15,.68) 100%)'}} />
          {/* affiche un peu plus petite (son propre titre ne doit pas écraser le nôtre), affiches voisines atténuées */}
          {vign.slice(1, 3).map((v, i) => (
            <Img key={v} src={staticFile(v)} style={{position: 'absolute', top: afficheHaut ? 660 : 200, [i ? 'right' : 'left']: 60, width: 260, height: 346, objectFit: 'cover', borderRadius: 12, border: `4px solid ${C.creme}`, transform: `rotate(${i ? 7 : -7}deg)`, boxShadow: '0 20px 50px rgba(0,0,0,.45)', filter: 'brightness(.8) saturate(.9)'}} />
          ))}
          <Img src={staticFile(vign[0])} style={{position: 'absolute', left: (1080 - 410) / 2, top: afficheHaut ? 600 : 130, width: 410, height: 512, objectFit: 'cover', borderRadius: 14, border: `5px solid ${C.creme}`, transform: 'rotate(-1.5deg)', boxShadow: '0 30px 80px rgba(0,0,0,.55)'}} />
        </>
      ) : null}
      {m === 'cadre' ? (
        <div style={{position: 'absolute', left: 56, right: 56, top: 128, height: hautCadre, borderRadius: 16, overflow: 'hidden', transform: 'rotate(-1.2deg)', boxShadow: '0 30px 70px rgba(11,11,15,.35)'}}>
          <Photo src={photo!} position={position} />
        </div>
      ) : null}
      {m === 'bandeau' ? (
        <>
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: hautBandeau, overflow: 'hidden'}}>
            <Photo src={photo!} position={position} style={vif ? {filter: 'contrast(1.04) saturate(1.25) brightness(1.15)'} : undefined} />
            {/* 17/12/2026 (critique) : une photo sombre coupait la case en deux ; voile corail pour lier la photo à l'aplat */}
            {vif ? <AbsoluteFill style={{background: `linear-gradient(180deg, rgba(255,90,60,0) 40%, ${C.corail} 100%)`, opacity: 0.55}} /> : null}
            <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(11,11,15,.4) 0%, rgba(11,11,15,0) 25%)'}} />
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, top: hautBandeau, height: 10, background: vif ? C.nuit : C.corail}} />
        </>
      ) : null}
      <Signature sombre={papier} />
      {grand ? (
        <div style={{position: 'absolute', left: 50, top: 150, fontFamily: T, fontWeight: 800, fontStretch: '75%', fontSize: 420, lineHeight: 0.8, letterSpacing: '-0.04em', color: C.corail}}>{grand}</div>
      ) : null}
      {m === 'haut' || afficheHaut ? (
        <>
          <div style={{position: 'absolute', left: 56, right: 56, top: 150}}>{texte}</div>
          {pile ? <div style={{position: 'absolute', right: 70, bottom: BAS_GRILLE, display: 'flex', justifyContent: 'flex-end'}}>{pile}</div> : null}
        </>
      ) : m === 'centre' ? (
        <div style={{position: 'absolute', left: 56, right: 56, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', paddingTop: 60}}>
          {pile ? <div style={{marginBottom: 40}}>{pile}</div> : null}
          {texte}
        </div>
      ) : (
        <>
          {pile && petites ? <div style={{position: 'absolute', right: 70, top: (m === 'cadre' ? 128 + hautCadre : hautBandeau) - 200}}>{pile}</div> : null}
          {/* bas : 150 px libres, Instagram y affiche le nombre de vues dans la grille du profil (20/11/2026) */}
          <div style={{position: 'absolute', left: 56, right: 56, bottom: BAS_GRILLE}}>
            {pile && !petites ? <div style={{marginBottom: 40}}>{pile}</div> : null}
            {texte}
          </div>
        </>
      )}
      <Grain o={papier || vif ? 0.12 : 0.08} />
      <ControleVisuel />
    </AbsoluteFill>
  );
};

/** Diapo soirée : fond papier, affiche officielle en grand, date corail, infos en Inter. */
export const DiapoSoiree: React.FC<{s: Soiree; i: number; n: number}> = ({s, i, n}) => {
  const nom = nomCourt(s.nom, s.lieu);
  const [jour, num, mois] = s.jour.replace(/\./g, '').split(' ');
  const w = s.ratio ? Math.min(960, 860 * s.ratio) : undefined;
  return (
    <AbsoluteFill style={{background: C.papier, overflow: 'hidden'}}>
      <Signature sombre />{/* pas de compteur maison : Instagram affiche déjà le sien, au même endroit (chevauchement, nombres différents) */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 112, height: 880, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <Img data-verif="image" src={staticFile(s.image)} style={w ? {width: w, height: w / s.ratio!, borderRadius: 14, boxShadow: '0 30px 70px rgba(11,11,15,.35)'} : {maxWidth: 960, maxHeight: 860, borderRadius: 14, boxShadow: '0 30px 70px rgba(11,11,15,.35)'}} />
      </div>
      <div style={{position: 'absolute', left: 56, right: 56, bottom: 60, display: 'flex', gap: 34, alignItems: 'flex-end'}}>
        <div style={{textAlign: 'center', minWidth: 170}}>
          <div style={{fontFamily: B, fontWeight: 800, fontSize: 28, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.nuit}}>{jour}</div>
          <div style={{fontFamily: T, fontWeight: 800, fontStretch: '75%', fontSize: 170, lineHeight: 0.82, color: C.corail, letterSpacing: '-0.03em'}}>{num}</div>
          <div style={{fontFamily: B, fontWeight: 800, fontSize: 28, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.nuit}}>{mois}</div>
        </div>
        <div style={{flex: 1, borderLeft: `3px solid ${C.nuit}`, paddingLeft: 32, paddingBottom: 6}}>
          <Ajuste max={26} style={{fontFamily: B, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.gris}}>{s.genre}</Ajuste>
          <Titre taille={92} lignes={2} couleur={C.nuit} style={{marginTop: 8}}>{nom}</Titre>
          <Ajuste max={30} lignes={2} interligne={1.3} style={{fontFamily: B, fontWeight: 600, color: C.nuit, marginTop: 16}}>
            {[s.heures?.replace(/^dès /, ''), s.prix, s.lieu.split('·')[0].replace(/\s*\([^)]*\)/g, '').trim()].filter(Boolean).join('  ·  ')}
          </Ajuste>
        </div>
      </div>
      <Grain o={0.12} />
      <ControleVisuel />
    </AbsoluteFill>
  );
};

/** Dernière diapo : photo, question, liste numérotée, appel à commenter. */
export const DiapoFin: React.FC<{soirees: Soiree[]; photo: string; question?: string}> = ({soirees, photo, question = 'Tu vas [où] cette semaine ?'}) => (
  <AbsoluteFill style={{background: C.nuit, overflow: 'hidden'}}>
    <Photo src={photo} assombrir={0.62} />
    <Voile bas={0.95} haut={0.6} />
    <Signature />
    <div style={{position: 'absolute', left: 56, right: 56, top: 170}}>
      <Titre taille={130}>{question}</Titre>
    </div>
    <div style={{position: 'absolute', left: 56, right: 56, bottom: 270}}>
      {soirees.map((s, i) => (
        <div key={i} style={{display: 'flex', alignItems: 'baseline', gap: 26, padding: soirees.length > 6 ? '9px 0' : '18px 0', borderTop: `1.5px solid ${C.creme}55`}}>
          <span style={{fontFamily: T, fontWeight: 800, fontStretch: '75%', fontSize: soirees.length > 6 ? 44 : 52, color: C.corail, width: 60}}>{i + 1}</span>
          <Ajuste max={38} style={{fontFamily: B, fontWeight: 700, color: C.creme, flex: 1, minWidth: 0, whiteSpace: 'nowrap'}}>{nomCourt(s.nom, s.lieu)}</Ajuste>
          <span style={{fontFamily: B, fontWeight: 500, fontSize: 28, color: C.creme, opacity: 0.75, whiteSpace: 'nowrap'}}>{s.jour.split(' ').slice(0, 2).join(' ').toLowerCase()}</span>
        </div>
      ))}
    </div>
    {/* Renvoi vers le site : l'agenda complet (toutes les soirées, filtres par ville, style et prix). */}
    <div data-verif="bloc" style={{position: 'absolute', left: 56, right: 56, bottom: 150, display: 'flex', alignItems: 'center', gap: 16, padding: '18px 0', borderTop: `1.5px solid ${C.creme}55`, fontFamily: B, color: C.creme, whiteSpace: 'nowrap'}}>
      <span style={{fontWeight: 500, fontSize: 30, opacity: 0.85}}>Toutes les soirées de la Côte sur</span>
      <span style={{fontWeight: 800, fontSize: 36, color: C.corail}}>teufyparty.com</span>
    </div>
    <div style={{position: 'absolute', left: 56, right: 56, bottom: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
      <Etiquette>Commente le numéro</Etiquette>
      <span data-verif="bloc" style={{fontFamily: B, fontWeight: 600, fontSize: 28, color: C.creme, opacity: 0.85, whiteSpace: 'nowrap'}}>et enregistre pour plus tard</span>
    </div>
    <Grain o={0.08} />
    <ControleVisuel />
  </AbsoluteFill>
);

/** Carrousel complet des sorties (même props que l'ancien, plus les photos de la DA). */
export const CarrouselFlash: React.FC<{soirees: Soiree[]; slide: number; titre: string; sous?: string; photo?: string; photoFin?: string; rubrique?: string; question?: string; mise?: Mise}> = ({soirees, slide, titre, sous, photo = 'decors/da/danse.jpg', photoFin = 'decors/da/selfie.jpg', rubrique = "Sorties · Côte d'Azur", question, mise}) => {
  const n = soirees.length;
  if (slide === 0) return <Couverture photo={photo} rubrique={rubrique} titre={titre} sous={sous} vignettes={[...soirees.filter((s: any) => s.vedette), ...soirees.filter((s: any) => !s.vedette)].map((s) => s.image)} glisse mise={mise} />;
  if (slide > n) return <DiapoFin soirees={soirees} photo={photoFin} question={question} />;
  return <DiapoSoiree s={soirees[slide - 1]} i={slide} n={n} />;
};

/** Post « flash » de la veille (annonce exceptionnelle ou actu nuit) dans la DA : photo de nuit, visuel officiel, titre, source. */
const ALERTE = '#E3261B'; // rouge d'alerte : réservé aux infos de dernière minute
export type FlashDA = {type: 'annonce' | 'actu'; surtitre: string; titre: string; sous_titre: string; faits: string[]; source: string; date: string; image?: string};
export const PostFlashDA: React.FC<{f: FlashDA; photo?: string}> = ({f, photo}) => {
  const fond = photo || (f.type === 'actu' ? 'decors/da/foule.jpg' : 'decors/da/lasers.jpg');
  return (
    <AbsoluteFill style={{background: C.nuit, overflow: 'hidden'}}>
      <Photo src={fond} assombrir={0.66} />
      <Voile bas={0.95} haut={0.6} />
      {/* Bandeau d'alerte : on comprend au premier coup d'œil que c'est une info importante qui vient de tomber */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 150, background: ALERTE, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 48px', boxShadow: '0 12px 40px rgba(0,0,0,.45)'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
          <svg width={54} height={54} viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill={C.creme} /></svg>
          <span style={{fontFamily: T, fontWeight: 800, fontStretch: '80%', fontSize: 64, color: C.creme, letterSpacing: '-0.01em', lineHeight: 1}}>INFO DE DERNIÈRE MINUTE</span>
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 150, height: 22, background: `repeating-linear-gradient(-45deg, ${C.nuit} 0 22px, ${C.creme} 22px 44px)`}} />
      <div style={{position: 'absolute', left: 48, right: 48, top: 200, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(11,11,15,.7)', border: `2px solid ${ALERTE}`, borderRadius: 999, padding: '8px 20px'}}>
          <span style={{width: 18, height: 18, borderRadius: '50%', background: ALERTE, boxShadow: `0 0 0 6px ${ALERTE}55`}} />
          <span style={{fontFamily: B, fontWeight: 800, fontSize: 26, letterSpacing: '0.12em', color: C.creme}}>EN DIRECT · {f.date}</span>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <Img src={staticFile('logo.png')} style={{height: 38}} />
          <span style={{fontFamily: B, fontWeight: 700, fontSize: 24, color: C.creme}}>@teufy_official</span>
        </div>
      </div>
      {f.image ? (
        <div style={{position: 'absolute', left: 0, right: 0, top: 270, height: 420, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <Img data-verif="image" src={staticFile(f.image)} style={{maxWidth: 860, maxHeight: 410, minHeight: 380, borderRadius: 14, boxShadow: '0 30px 80px rgba(0,0,0,.6)', transform: 'rotate(-2deg)'}} />
        </div>
      ) : null}
      {/* 03/12/2026 : la source passait sous le nombre de vues de la grille (bottom 64) */}
      <div style={{position: 'absolute', left: 56, right: 56, bottom: BAS_GRILLE}}>
        <Etiquette style={{marginBottom: 24}} fond={ALERTE} couleur={C.creme}>{f.surtitre}</Etiquette>
        <Titre taille={f.titre.length > 45 ? 92 : 112}>{f.titre}</Titre>
        {f.sous_titre ? <Ajuste max={38} lignes={2} interligne={1.25} style={{fontFamily: B, fontWeight: 600, color: C.creme, marginTop: 20}}>{f.sous_titre}</Ajuste> : null}
        {!f.image && f.faits.length ? (
          <div style={{marginTop: 26}}>
            {f.faits.slice(0, 3).map((x, i) => (
              <div key={i} style={{display: 'flex', gap: 18, padding: '12px 0', borderTop: `1.5px solid ${C.creme}44`, fontFamily: B, fontWeight: 500, fontSize: 30, color: C.creme, lineHeight: 1.25}}>
                <span style={{fontFamily: T, fontWeight: 800, color: C.corail}}>{i + 1}</span>{x}
              </div>
            ))}
          </div>
        ) : null}
        <Ajuste max={24} style={{fontFamily: B, fontWeight: 600, color: C.creme, opacity: 0.7, marginTop: 24, letterSpacing: '0.04em', whiteSpace: 'nowrap'}}>{`Source : ${f.source}`}</Ajuste>
      </div>
      <Grain o={0.08} />
      <ControleVisuel />
    </AbsoluteFill>
  );
};

/** Story qui relaie un nouveau post (1080×1920) : la couverture du post en grand, « Nouveau post », renvoi vers le profil. */
export const StoryRelais: React.FC<{image: string; rubrique?: string; texte?: string; entier?: boolean}> = ({image, rubrique = 'Nouveau post', texte = 'Le post complet est sur le profil', entier = false}) => (
  <AbsoluteFill style={{background: C.nuit, overflow: 'hidden'}}>
    <Img src={staticFile(image)} style={{position: 'absolute', inset: -120, width: 1320, height: 2160, objectFit: 'cover', filter: 'blur(60px) saturate(1.3) brightness(0.45)'}} />
    <div style={entier ? {position: 'absolute', left: 0, right: 0, top: 150, bottom: 470, display: 'flex', alignItems: 'center', justifyContent: 'center'} : {position: 'absolute', left: 0, right: 0, top: 200, display: 'flex', justifyContent: 'center'}}>
      {/* entier : affiche de soirée montrée en entier (jamais recadrée), quelle que soit sa forme. */}
      <Img data-verif="image" src={staticFile(image)} style={entier ? {maxWidth: 980, maxHeight: 1300, width: 'auto', height: 'auto', borderRadius: 22, boxShadow: '0 40px 100px rgba(0,0,0,.6)', transform: 'rotate(-1.5deg)'} : {width: 860, height: 1075, objectFit: 'cover', borderRadius: 22, boxShadow: '0 40px 100px rgba(0,0,0,.6)', transform: 'rotate(-2deg)'}} />
    </div>
    <div style={{position: 'absolute', left: 70, right: 70, bottom: 230, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 22}}>
      <Etiquette>{rubrique}</Etiquette>
      <Ajuste max={52} lignes={2} interligne={1.15} style={{alignSelf: 'stretch', fontFamily: B, fontWeight: 700, color: C.creme}}>{texte}</Ajuste>
    </div>
    <Grain o={0.08} />
    <ControleVisuel />
  </AbsoluteFill>
);

/** Couverture de reel (1080×1920) : même grammaire que les posts, tout le texte dans la zone 3:4 centrale
 *  (y 240 → 1680) que la grille du profil affiche. Le feed reste cohérent entre posts et reels. */
// Bouton lecture (18/11/2026, directeur : couverture « qui corresponde au flux, mais qui montre quand même que c'est un
// réel ») : rond de verre dépoli + triangle crème, dans la zone visible de la grille (recadrage 4:5 : y 285 → 1635).
const Lecture: React.FC<{top?: number}> = ({top = 700}) => (
  <div style={{position: 'absolute', left: 540 - 92, top, width: 184, height: 184, borderRadius: '50%', background: 'rgba(11,11,15,.42)', backdropFilter: 'blur(14px)', border: '5px solid rgba(244,239,230,.9)', boxShadow: '0 18px 60px rgba(0,0,0,.45)'}}>
    <div style={{position: 'absolute', left: 70, top: 50, width: 0, height: 0, borderTop: '42px solid transparent', borderBottom: '42px solid transparent', borderLeft: `68px solid ${C.creme}`}} />
  </div>
);
// Zone vue dans la grille du profil (recadrage 3:4) : y 240 → 1680 ; Instagram y pose son icône en haut à droite et le nombre de
// vues en bas à gauche : contenu entre y 300 et y 1500, coin haut droit libre (relevé du 20/11/2026).
const MarqueReel: React.FC = () => (
  <div data-verif="bloc" style={{display: 'flex', alignItems: 'center', gap: 10, background: C.creme, color: C.nuit, borderRadius: 6, padding: '9px 16px 9px 14px'}}>
    <div style={{width: 0, height: 0, borderTop: '11px solid transparent', borderBottom: '11px solid transparent', borderLeft: `17px solid ${C.nuit}`}} />
    <span style={{fontFamily: B, fontWeight: 800, fontSize: 26, letterSpacing: '0.14em'}}>RÉEL</span>
  </div>
);
export const CouvertureReel: React.FC<{photo: string; position?: string; rubrique: string; titre: string; sous?: string; lecture?: boolean; mise?: Mise; marque?: boolean}> = ({photo, position, rubrique, titre, sous, lecture = true, mise: miseDemandee = 'bas', marque = true}) => {
  const mise = (miseDemandee === 'affiche' || miseDemandee === 'affiche-haut' ? 'bas' : miseDemandee) as Exclude<Mise, 'affiche' | 'affiche-haut'>; // pas d'affiche sur un reel
  const papier = mise === 'cadre'; // 03/12/2026 (directeur) : du crème dans la grille, « ça fait respirer »
  const vif = mise === 'bandeau'; // 17/12/2026 (directeur : grille « trop sombre et triste ») : aplat corail, comme les posts
  const encre = papier || vif ? C.nuit : C.creme;
  const centre = mise === 'centre';
  const texte = (
    <>
      <div style={{display: 'flex', gap: 14, alignItems: 'center', justifyContent: centre ? 'center' : 'flex-start', marginBottom: 26}}>
        {marque ? <MarqueReel /> : null}
        <Etiquette fond={papier || vif ? C.nuit : C.corail} couleur={papier || vif ? C.creme : C.nuit}>{rubrique}</Etiquette>
      </div>
      <Titre taille={128} lignes={3} couleur={encre} accent={C.corail} accentFond={vif ? C.nuit : undefined} style={centre ? {textAlign: 'center'} : undefined}>{titre}</Titre>
      {sous ? <Ajuste max={36} lignes={2} interligne={1.25} style={{fontFamily: B, fontWeight: 500, color: encre, opacity: 0.85, marginTop: 22, textAlign: centre ? 'center' : 'left'}}>{sous}</Ajuste> : null}
    </>
  );
  // position du bouton lecture selon la mise
  const yLecture = {bas: 720, haut: 1150, cadre: 608, bandeau: 600, centre: 500}[mise];
  return (
    <AbsoluteFill style={{background: papier ? C.papier : vif ? C.corail : C.nuit, overflow: 'hidden'}}>
      {mise === 'bas' ? <><Photo src={photo} position={position} /><AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(11,11,15,.35) 0%, rgba(11,11,15,0) 22%, rgba(11,11,15,0) 45%, rgba(11,11,15,.35) 60%, rgba(11,11,15,.92) 88%, rgba(11,11,15,.95) 100%)'}} /></> : null}
      {mise === 'haut' ? <><Photo src={photo} position={position} /><AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(11,11,15,.95) 0%, rgba(11,11,15,.9) 30%, rgba(11,11,15,.7) 45%, rgba(11,11,15,.05) 62%, rgba(11,11,15,.2) 85%, rgba(11,11,15,.6) 100%)'}} /></> : null}
      {mise === 'centre' ? <><Photo src={photo} position={position} assombrir={0.32} /><AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 50%, rgba(11,11,15,.4) 0%, rgba(11,11,15,.2) 45%, rgba(11,11,15,.6) 85%)'}} /></> : null}
      {mise === 'cadre' ? (
        <div style={{position: 'absolute', left: 56, right: 56, top: 400, height: 600, borderRadius: 18, overflow: 'hidden', transform: 'rotate(-1.2deg)', boxShadow: '0 30px 70px rgba(11,11,15,.35)'}}>
          <Photo src={photo} position={position} />
        </div>
      ) : null}
      {mise === 'bandeau' ? (
        <>
          <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 1000, overflow: 'hidden'}}>
            <Photo src={photo} position={position} />
            <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(11,11,15,.55) 0%, rgba(11,11,15,0) 35%)'}} />
          </div>
          <div style={{position: 'absolute', left: 0, right: 0, top: 1000, height: 10, background: vif ? C.nuit : C.corail}} />
        </>
      ) : null}
      {/* Marque « RÉEL » (19/11/2026, directeur : « on doit vite pouvoir différencier les réels des posts ») : pastille en
          haut à droite, toujours au même endroit, sur toutes les couvertures de reel (jamais sur un post). */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 300 - 48}}><Signature sombre={papier} /></div>
      {lecture ? <Lecture top={yLecture} /> : null}
      {mise === 'haut' ? <div style={{position: 'absolute', left: 56, right: 56, top: 400}}>{texte}</div>
        : centre ? <div style={{position: 'absolute', left: 56, right: 56, top: 760, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>{texte}</div>
        : <div style={{position: 'absolute', left: 56, right: 56, bottom: 1920 - 1500}}>{texte}</div>}
      <Grain o={papier || vif ? 0.12 : 0.08} />
      <ControleVisuel />
    </AbsoluteFill>
  );
};
