/* ============================================================
   One photo per client, by client id.

   A client page asks for photos/<clientId>.jpg on its own, so most
   of the time you only need to drop the file in. Put a line here
   when the file has another name or another extension:

     "C-0003": "photos/sajid.jpg"

   No entry and no file means no photo, and the page shows no frame.
   ============================================================ */
window.MJClientPhotos = {
  /* One display picture per client, published under a random file name when the
     coach asks for it. Nothing here is a measurement photo. */
  "C-0001": "photos/mj-2f1f541d63ddfb2d.png"
};
