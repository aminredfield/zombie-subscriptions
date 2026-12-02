import { phase } from '../monsters/parseSession.js';
import { getMonster } from '../monsters/monsterStore.js';
import { Dossier } from './dossier/Dossier.js';
import { Graveyard } from './graveyard/Graveyard.js';
import { HoundAnimation } from './graveyard/HoundAnimation.js';
import { Landing } from './landing/Landing.js';
import { PrivacyDialog } from './landing/PrivacyDialog.js';
import { ParserQuestion } from './parserDialogs/ParserQuestion.js';
import { Report } from './report/Report.js';
import { Moon } from './scene/Moon.js';
import { NightSky } from './scene/NightSky.js';
import { AddTrapDialog } from './traps/AddTrapDialog.js';
import { openMonsterId, privacyOpen, trapDialogOpen } from './uiState.js';
import './App.css';

/** Routes between the screens by session phase. One <h1>; every screen heading is an <h2>. */
export function App() {
  const current = phase.value;
  const openId = openMonsterId.value;
  const openMonster = openId ? getMonster(openId) : undefined;

  return (
    <>
      <NightSky />
      <header class={`site-header${current === 'landing' ? ' site-header--hero' : ''}`}>
        <Moon />
        <h1 class="site-title">Zombie Subscriptions</h1>
      </header>

      <main class="screen">
        {current === 'landing' && <Landing />}
        {current === 'parsing' && <HoundAnimation />}
        {current === 'questions' && <ParserQuestion />}
        {current === 'hunt' && <Graveyard />}
        {current === 'report' && <Report />}
      </main>

      {privacyOpen.value && <PrivacyDialog />}
      {current === 'hunt' && trapDialogOpen.value && <AddTrapDialog />}
      {current === 'hunt' && openMonster && <Dossier monster={openMonster} />}
    </>
  );
}
