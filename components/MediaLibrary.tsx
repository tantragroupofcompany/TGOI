"use client";
import { useState } from "react";
import ImageUpload from "@/components/corporate/ImageUpload";
export default function MediaLibrary() {
  const [image, setImage] = useState("");
  return (
    <section className="portal-panel">
      <h2>Media management</h2>
      <p>
        Upload a group image and use its site path in a company profile or page.
      </p>
      <ImageUpload
        value={image}
        onChange={setImage}
        label="Upload website image"
      />
      {image && <p role="status">Image ready: {image}</p>}
    </section>
  );
}
