import {Config} from 'remotion';

Config.Rendering.setImageFormat('jpeg');
Config.Output.setOverwriteOutput(true);
Config.Bundling.overrideWebpackConfig((current) => current);
Config.Logging.setLevel('info');
