import { IntroOverlay } from '../components/IntroOverlay'
import { LoadingVeil } from '../components/LoadingVeil'
import { MusicPlayer } from '../components/MusicPlayer'
import { PartHoverLayer } from '../components/PartHoverLayer'
import { SceneProbeBridge } from '../components/SceneProbeBridge'
import { SceneSlot } from '../components/SceneSlot'
import { ScrollTrack } from '../components/ScrollTrack'
import { SailingWhisper } from '../components/SailingWhisper'
import { StoryStage } from '../components/StoryStage'
import { StoryScrollProvider } from '../lib/storyScroll'
import { ViewZoomControls } from '../components/ViewZoomControls'

export default function Home() {
  return (
    <StoryScrollProvider>
      <LoadingVeil />
      <SceneSlot />
      <IntroOverlay />
      <ViewZoomControls />
      <MusicPlayer />
      <PartHoverLayer />
      <SailingWhisper />
      <StoryStage />
      <ScrollTrack />
      <SceneProbeBridge />
    </StoryScrollProvider>
  )
}
