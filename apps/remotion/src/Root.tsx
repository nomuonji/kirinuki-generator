// Only the weights the templates use, so the bundle stays small.
import "@fontsource/noto-sans-jp/800.css";
import "@fontsource/noto-sans-jp/900.css";
import "@fontsource/shippori-mincho-b1/800.css";
import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/dotgothic16/400.css";
import "@fontsource/zen-kaku-gothic-new/500.css";
import "@fontsource/zen-kaku-gothic-new/700.css";
import "@fontsource/zen-kaku-gothic-new/900.css";
import "@fontsource/yusei-magic/400.css";
import "@fontsource/m-plus-rounded-1c/900.css";

import {Composition} from "remotion";
import {VideoWithBands} from "./VideoWithBands";
import {z} from "zod";
import {ReferenceEdit,referenceEditSchema} from "./design/reference/ReferenceEdit";

const reactionTimelineSchema = z.object({
	startFrame: z.number().int().nonnegative(),
	durationInFrames: z.number().int().positive(),
	text: z.string(),
	emotion: z.string().optional(),
});

const subtitleTimelineSchema = z.object({
	startFrame: z.number().int().nonnegative(),
	endFrame: z.number().int().positive(),
	text: z.string(),
});

export const inputPropsSchema = z.object({
	videoFileName: z.string(),
	topText: z.string(),
	bottomText: z.string(),
	topRichText: z.string().optional(),
	bottomRichText: z.string().optional(),
	sourceVideoTitle: z.string().optional(),
	fallbackMascot: z.object({enabled: z.boolean(), size: z.number().optional(), right: z.number().optional(), insetTop: z.number().optional()}).optional(),
	renderSpecVersion: z.number().int().optional(),
	sourceAspect: z.number().positive().optional(),
	durationInFrames: z.number().positive(),
	reactionTimeline: z.array(reactionTimelineSchema).optional(),
	subtitleTimeline: z.array(subtitleTimelineSchema).optional(),
	template: z.string().optional(),
	variant: z.number().int().nonnegative().optional(),
	designSeed: z.number().int().nonnegative().optional(),
});

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Composition
                id="ReferenceEdit"
                component={ReferenceEdit}
                durationInFrames={90} fps={30} width={1080} height={1920}
                schema={referenceEditSchema}
                defaultProps={{videoFileName:"out_clips/clip_001_84-125.mp4",sourceAspect:16/9,durationInFrames:90,profile:"dense",title:[[{text:"編集プレビュー",color:"yellow"}],[{text:"発言",color:"white"},{text:"強調",color:"red"}]],gameCrop:{x:0,y:0,w:1,h:1},faceCrop:{x:0.65,y:0.5,w:0.35,h:0.5},captions:[],gameCrops:[],faceCrops:[],effects:[],audio:[],sourceVolume:1}}
                calculateMetadata={async ({props}) => ({durationInFrames:props.durationInFrames})}
            />
            <Composition
				id="VideoWithBands"
				component={VideoWithBands}
				// A dummy duration is required, but it is overridden by calculateMetadata.
				durationInFrames={1}
				fps={30}
				width={1080}
				height={1920}
				schema={inputPropsSchema}
				defaultProps={{
					videoFileName: "out_clips/clip_001_84-125.mp4",
					topText: "",
					bottomText: "",
					topRichText: undefined,
					bottomRichText: undefined,
					sourceVideoTitle: "",
					durationInFrames: 1200,
					reactionTimeline: [],
				}}
				calculateMetadata={async ({props}) => ({durationInFrames: props.durationInFrames})}
			/>
		</>
	);
};
