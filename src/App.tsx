import { useEffect, useLayoutEffect, useState } from 'react';
import type { CardDef, Opponent, Rules } from './game/types';
import { crtEnabled, onCrtChange } from './game/effects';
import type { ShoreFind } from './game/exploration';
import { applyDifficulty, difficultyLabel, type Difficulty } from './game/difficulty';
import { normalizeRules } from './game/logic';
import { claimFind, loadSave, persist, recordMatch, resetSave, type MatchMode, type MatchResult, type Save } from './game/store';
import { sound } from './game/sound';
import StartScreen from './components/StartScreen';
import MapScreen from './components/MapScreen';
import Collection from './components/Collection';
import Tutorial from './components/Tutorial';
import DeckPicker from './components/DeckPicker';
import GameBoard from './components/GameBoard';
import StoryChronicles from './components/StoryChronicles';
import OptionsScreen from './components/OptionsScreen';

type Screen = 'start' | 'map' | 'collection' | 'tutorial' | 'deck' | 'game' | 'story' | 'options';

const TUTOR: Opponent = {
  id: 'tutor',
  name: 'Coach Pua',
  title: 'Beach Instructor',
  location: 'Besaid Training Shallows',
  style: 'rookie',
  rules: { same: false, plus: false },
  deck: ['fin1', 'crab1', 'bird1', 'hound1', 'sprite1'],
  x: 0,
  y: 0,
  intro: 'Aloha, young player! Let’s have a friendly warm-up game in the shallows. No cards at risk!',
  winQuote: 'Good try! Remember, look for low numbers on adjacent cards!',
  loseQuote: 'Splendid placement! You’ve got natural talent for the island game. Keep one of my cards as a souvenir!',
  color: '#38bdf8',
  avatarIcon: '🌴',
};

const FREE_RIVAL: Opponent = {
  id: 'free',
  name: 'Beach Wanderer',
  title: 'Casual Player',
  location: 'Sunny Driftwood Shore',
  style: 'greedy',
  rules: { same: false, plus: false },
  deck: ['fin2', 'crab2', 'bird2', 'hound2', 'golem1', 'sprite2', 'fin3', 'crab3'],
  x: 0,
  y: 0,
  intro: 'Hey! The tide is low and the sun is warm. Care for a quick casual match?',
  winQuote: 'Haha, that was fun! Nothing beats playing cards on the warm sand.',
  loseQuote: 'Well played! Your defense was tighter than a fresh blitzball!',
  color: '#fb923c',
  avatarIcon: '🏄',
};

export default function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [screen, setScreen] = useState<Screen>('start');
  const [prevScreen, setPrevScreen] = useState<Screen>('start');
  const [opp, setOpp] = useState<Opponent>(FREE_RIVAL);
  const [deck, setDeck] = useState<CardDef[]>([]);
  const [matchMode, setMatchMode] = useState<MatchMode>('free');
  const [isRematch, setIsRematch] = useState(false);
  const [matchNumber, setMatchNumber] = useState(0);
  const [challengeDifficulty, setChallengeDifficulty] = useState<Difficulty>('normal');
  // Rules chosen in the Free Game match settings window, kept for the session.
  // Chain Attack starts on so the classic chain-flip is always in play.
  const [freeRules, setFreeRules] = useState<Rules>({ same: false, plus: false, chainAttack: true });
  const [crt, setCrt] = useState(crtEnabled);

  useEffect(() => { persist(save); }, [save]);
  useEffect(() => onCrtChange(setCrt), []);
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('no-crt', !crt);
  }, [crt]);

  const update = (change: (current: Save) => Save) => {
    setSave((current) => change(current));
  };

  const startChallenge = (o: Opponent, rematch: boolean, difficulty: Difficulty) => {
    const base = rematch && o.rematchDeck ? { ...o, deck: o.rematchDeck } : o;
    const applied = applyDifficulty(base.rules, base.style, difficulty);
    setOpp({ ...base, rules: applied.rules, style: applied.style });
    setChallengeDifficulty(difficulty);
    setMatchMode('stake');
    setIsRematch(rematch);
    setScreen('deck');
  };

  const startFree = () => {
    setOpp(FREE_RIVAL);
    setMatchMode('free');
    setIsRematch(false);
    setScreen('deck');
  };

  const startTutorial = () => {
    setOpp(TUTOR);
    setMatchMode('tutorial');
    setIsRematch(false);
    setScreen('deck');
  };

  const finish = (result: MatchResult, taken?: CardDef, lost?: CardDef) => {
    update((current) => recordMatch(current, result, matchMode, opp.id, taken?.id, lost?.id));
    setScreen(matchMode === 'stake' ? 'map' : 'start');
  };

  const stats = { wins: save.wins, losses: save.losses, cards: save.collection.length };

  switch (screen) {
    case 'options':
      return <OptionsScreen save={save} onLoad={(restored) => {
        if (!persist(restored)) return false;
        setSave(restored);
        return true;
      }} onBack={() => setScreen('start')} />;
    case 'map':
      return (
        <MapScreen
          defeated={save.defeated}
          visited={save.visited}
          collection={save.collection}
          onChallenge={startChallenge}
          onCollectFind={(find: ShoreFind) => update((current) => claimFind(current, find))}
          onOpenStory={() => {
            setPrevScreen('map');
            setScreen('story');
          }}
          onBack={() => setScreen('start')}
        />
      );
    case 'collection':
      return <Collection collection={save.collection} seen={save.seen} visited={save.visited} onBack={() => setScreen('start')} />;
    case 'story':
      return <StoryChronicles defeated={save.defeated} visited={save.visited} onBack={() => setScreen(prevScreen)} />;
    case 'tutorial':
      return <Tutorial onPractice={startTutorial} onBack={() => setScreen('start')} />;
    case 'deck':
      return (
        <DeckPicker
          collection={save.collection}
          title={matchMode === 'tutorial' ? 'Practice Match · Choose 5' : matchMode === 'stake' ? `${isRematch ? 'Rematch' : 'Challenge'}: ${opp.name}${challengeDifficulty !== 'normal' ? ` · ${difficultyLabel(challengeDifficulty)}` : ''}` : 'Free Match · Choose 5'}
          matchRules={matchMode === 'free' ? { opponentName: FREE_RIVAL.name, initialRules: freeRules } : undefined}
          onConfirm={(d, rules) => {
            setDeck(d);
            if (matchMode === 'free' && rules) {
              const normalized = normalizeRules(rules);
              setFreeRules(normalized);
              setOpp({ ...FREE_RIVAL, rules: normalized });
            }
            setMatchNumber((n) => n + 1);
            setScreen('game');
          }}
          onBack={() => setScreen(matchMode === 'stake' ? 'map' : 'start')}
        />
      );
    case 'game':
      return (
        <GameBoard
          key={matchNumber}
          opponent={opp}
          playerDeck={deck}
          collectionSize={save.collection.length}
          mode={matchMode}
          onFinish={finish}
          onQuit={() => setScreen(matchMode === 'stake' ? 'map' : 'start')}
        />
      );
    default:
      return (
        <StartScreen
          stats={stats}
          onNav={(s) => {
            setPrevScreen('start');
            if (s === 'free') {
              startFree();
            } else {
              setScreen(s);
            }
          }}
          onReset={() => {
            if (confirm('Erase all memory card progress and card collection?')) {
              sound.cancel();
              setSave(resetSave());
            }
          }}
        />
      );
  }
}
