export default defineRouteMiddleware((to, from) => {
  // Redirect /postId to /posts/postId
  if (/^\d+$/.test(to.path.slice(1))) {
    return navigateTo(`/posts${to.path}`);
  }
});
