import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const SELFIE_MAX_WIDTH = 800;
const SELFIE_COMPRESS = 0.7;

// TODO: Replace with Prembly RN SDK (react-native-identity-kyc) once installed.
// The SDK gives us active liveness (head-turn challenge) which the CBN circular requires.
// Until then, expo-image-picker captures a still selfie and the backend's face
// endpoints do passive anti-spoof on the submitted image.
// Returns raw base64 (no data-URI prefix), or null if the user cancels.
export async function captureSelfie(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Camera permission is required to verify your identity.');
  }

  const result = await ImagePicker.launchCameraAsync({
    cameraType: ImagePicker.CameraType.front,
    quality: 1,
    exif: false,
  });

  const asset = result.canceled ? undefined : result.assets?.[0];
  if (!asset?.uri) {
    return null;
  }

  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > SELFIE_MAX_WIDTH) {
    context.resize({ width: SELFIE_MAX_WIDTH });
  }

  const image = await context.renderAsync();
  const { base64 } = await image.saveAsync({
    compress: SELFIE_COMPRESS,
    format: SaveFormat.JPEG,
    base64: true,
  });

  if (__DEV__) {
    console.log('[captureSelfie] base64 length', base64?.length);
  }

  return base64 ?? null;
}
