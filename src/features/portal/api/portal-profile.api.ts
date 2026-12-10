import { graphqlClient } from "../../../shared/api/graphql-client";

const SET_MY_PORTAL_PROFILE_PHOTO = `
  mutation SetMyPortalProfilePhoto($fileId: ID) {
    setMyPortalProfilePhoto(fileId: $fileId)
  }
`;

export async function setMyPortalProfilePhoto(fileId: string | null): Promise<string | null> {
  const result = await graphqlClient<
    { setMyPortalProfilePhoto: string | null },
    { fileId: string | null }
  >(SET_MY_PORTAL_PROFILE_PHOTO, { fileId }, undefined, { bypassCache: true, cacheTimeMs: 0 });
  return result.setMyPortalProfilePhoto;
}
