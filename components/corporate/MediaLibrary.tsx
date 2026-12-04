"use client";
import { useState } from "react";
import ImageUpload from "./ImageUpload";
export default function MediaLibrary({ assets }: { assets: string[] }) {
  const [urls, setUrls] = useState(assets);
  return (
    <>
      <ImageUpload
        value=""
        label="Upload image"
        onChange={(u) => setUrls([u, ...urls])}
      />
      <ul className="grid sm:grid-cols-2 gap-4 mt-6">
        {urls.map((u) => (
          <li key={u}>
            <a href={u}>{u}</a>
          </li>
        ))}
      </ul>
    </>
  );
}
