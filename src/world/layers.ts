/**
 * Who sees what. Anything left alone is on layer 0 and is drawn by the camera, the water's mirror
 * and the sun's shadow map alike. Busy things split up: the detailed meshes are for the camera only,
 * and one plain stand-in serves the mirror and the shadows, where nobody can tell.
 */
export const EYE_ONLY = 1, MIRROR_ONLY = 2, SHADOW_ONLY = 3;
