import { ApiError, adminRoute } from '@/lib/api';
import { storeUpload } from '@/lib/images';

export const POST = adminRoute(async (request) => {
  let file: FormDataEntryValue | null = null;
  try {
    file = (await request.formData()).get('photo');
  } catch {
    throw new ApiError(400, 'The upload was interrupted. Please check your internet and try again.');
  }
  if (!(file instanceof File)) throw new ApiError(422, 'Please choose a photo to upload.');
  return { photo: await storeUpload(file) };
});
