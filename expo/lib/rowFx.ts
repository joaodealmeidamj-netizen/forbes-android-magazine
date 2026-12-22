import { FadeIn, LinearTransition, SlideOutRight } from "react-native-reanimated";

/** The same motion for every row of a list: a new row fades in, a removed row slides out, and the rest close the gap. */
export const rowFx = {
  entering: FadeIn.duration(260),
  exiting: SlideOutRight.duration(280),
  layout: LinearTransition.duration(260),
};
