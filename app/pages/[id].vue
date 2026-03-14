<template>
  <div class="alt-text-editor">
    <h1>Dirkjan Alt-Text Editor</h1>

    <div v-if="loading" class="loading">
      <p>Laden...</p>
    </div>

    <div v-else-if="error" class="error">
      <p>❌ Error: {{ error }}</p>
    </div>

    <!-- Conflict Resolution Screen -->
    <div v-else-if="conflict" class="conflict-screen">
      <div class="conflict-header">
        <h2>Post is aangepast</h2>
        <p>
          De post is ondertussen bijgewerkt op de server. Hieronder kun je zien
          wat er is veranderd en je eigen alt-text opnieuw aanpassen.
        </p>
      </div>

      <div class="image-container">
        <img v-if="mediaUrl" :src="mediaUrl" alt="Post image" />
      </div>

      <!-- Server Version Display -->
      <div class="server-version-box">
        <div class="server-info">
          <h3>📡 Actuele alt-text op server</h3>
          <small
            >Bijgewerkt:
            {{ formatDate(conflict.server_version.edited_at) }}</small
          >
        </div>

        <div
          class="server-content"
          v-if="conflict.server_version.media_description"
        >
          <strong>Huidge alt-text:</strong>
          <div class="content-display">
            {{ conflict.server_version.media_description }}
          </div>
          <button
            @click="copyToClipboard(conflict.server_version.media_description)"
            type="button"
            class="btn-copy"
          >
            📋 Kopieer alt-text
          </button>
        </div>

        <div v-else class="server-content">
          <p style="color: #999; font-style: italic">Geen alt-text ingevuld</p>
        </div>
      </div>

      <!-- Re-edit Form -->
      <form
        @submit.prevent="resubmitAfterConflict"
        class="editor-form conflict-form"
      >
        <h3>💻 Je nieuwe alt-text</h3>
        <div class="form-group">
          <textarea
            v-model="newDescription"
            rows="6"
            maxlength="1500"
            placeholder="Beschrijf wat je ziet op de afbeelding..."
            required
          ></textarea>
          <small>{{ newDescription.length }} / 1500 characters</small>
        </div>

        <div class="conflict-actions">
          <button type="submit" :disabled="submitting" class="btn-submit">
            {{ submitting ? "Opslaan..." : "Opnieuw opslaan" }}
          </button>
          <button type="button" @click="cancelConflict" class="btn-cancel">
            Annuleren
          </button>
        </div>
      </form>
    </div>

    <!-- Normal Editor -->
    <div v-else-if="post">
      <!-- Image Display -->
      <div class="image-container">
        <img v-if="mediaUrl" :src="mediaUrl" alt="Post image" />
      </div>

      <!-- Form -->
      <form @submit.prevent="submitForm" class="editor-form">
        <div class="form-group">
          <label for="description">Alt-text beschrijving:</label>
          <textarea
            id="description"
            v-model="newDescription"
            rows="6"
            maxlength="1500"
            placeholder="Beschrijf wat je ziet op de afbeelding..."
            required
          ></textarea>
          <small>{{ newDescription.length }} / 1500 characters</small>
        </div>

        <div v-if="currentDescription" class="current-description">
          <strong>Huidige beschrijving (gevuld):</strong>
          <p>{{ currentDescription }}</p>
        </div>

        <button type="submit" :disabled="submitting">
          {{ submitting ? "Opslaan..." : "Opslaan" }}
        </button>
      </form>

      <!-- Success Message -->
      <div v-if="success" class="success">
        ✅ Alt-text successfully updated!
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRoute } from "vue-router";

const route = useRoute();
const postId = route.params.id as string;

const loading = ref(true);
const error = ref("");
const success = ref(false);
const submitting = ref(false);
const conflict = ref<any>(null);

const post = ref<any>(null);
const mediaUrl = ref("");
const mediaId = ref("");
const currentDescription = ref("");
const newDescription = ref("");
const editedAt = ref<string | null>(null);

const formatDate = (date: string | null) => {
  if (!date) return "unknown";
  return new Date(date).toLocaleString("nl-NL");
};

const copyToClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    // Could add a toast notification here
  } catch (err) {
    error.value = "Kon niet kopiëren naar clipboard";
  }
};

onMounted(async () => {
  await fetchPost();
});

const fetchPost = async () => {
  try {
    loading.value = true;
    error.value = "";
    success.value = false;
    conflict.value = null;

    const response = await fetch(`/api/posts/${postId}`);

    if (!response.ok) {
      throw new Error(`Failed to fetch post: ${response.statusText}`);
    }

    const data = await response.json();

    post.value = data;
    mediaUrl.value = data.image_url;
    mediaId.value = data.media_id;
    editedAt.value = data.edited_at;

    console.log("Post fetched. edited_at:", editedAt.value);

    // Extract description without the link part
    if (data.current_description) {
      const parts = data.current_description.split("\n\nVul de alt-text aan:");
      currentDescription.value = parts[0].trim();
      newDescription.value = currentDescription.value;
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Unknown error";
  } finally {
    loading.value = false;
  }
};

const submitForm = async () => {
  try {
    submitting.value = true;
    error.value = "";
    success.value = false;
    conflict.value = null;

    console.log("Submitting form with edited_at:", editedAt.value);

    const response = await fetch(`/api/posts/${postId}/media`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        post_id: postId,
        media_id: mediaId.value,
        description: newDescription.value,
        edited_at: editedAt.value,
      }),
    });

    // Handle conflict (409)
    if (response.status === 409) {
      const conflictData = await response.json();
      conflict.value = conflictData;
      console.log("Conflict detected:", conflictData);
      return;
    }

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        errorData.statusMessage ||
          `Failed to update description: ${response.statusText}`,
      );
    }

    success.value = true;
    currentDescription.value = newDescription.value;
    await fetchPost(); // Reload to get updated edited_at

    setTimeout(() => {
      success.value = false;
    }, 3000);
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Unknown error";
  } finally {
    submitting.value = false;
  }
};

const useServerVersion = async () => {
  try {
    // Reload the post to get the server version
    await fetchPost();
    conflict.value = null;
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Unknown error";
  }
};

const resubmitAfterConflict = async () => {
  try {
    submitting.value = true;
    error.value = "";

    // Use the server's edited_at to resolve the conflict
    editedAt.value = conflict.value.server_version.edited_at;

    const response = await fetch(`/api/posts/${postId}/media`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        post_id: postId,
        media_id: mediaId.value,
        description: newDescription.value,
        edited_at: editedAt.value,
      }),
    });

    // Handle another conflict
    if (response.status === 409) {
      const conflictData = await response.json();
      conflict.value = conflictData;
      return;
    }

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        errorData.statusMessage ||
          `Failed to update description: ${response.statusText}`,
      );
    }

    success.value = true;
    conflict.value = null;
    currentDescription.value = newDescription.value;
    await fetchPost(); // Reload to get updated edited_at

    setTimeout(() => {
      success.value = false;
    }, 3000);
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Unknown error";
  } finally {
    submitting.value = false;
  }
};

const cancelConflict = () => {
  conflict.value = null;
  // Reload to reset
  fetchPost();
};
</script>

<style scoped>
.alt-text-editor {
  max-width: 800px;
  margin: 0 auto;
  padding: 2rem;
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

h1 {
  margin-bottom: 2rem;
  color: #333;
}

h2 {
  color: #d97706;
  margin-bottom: 1rem;
}

h3 {
  color: #555;
  margin-bottom: 0.75rem;
}

.loading,
.error,
.success {
  padding: 1rem;
  border-radius: 4px;
  margin-bottom: 1rem;
}

.loading {
  background: #e3f2fd;
  color: #1976d2;
}

.error {
  background: #ffebee;
  color: #c62828;
}

.success {
  background: #e8f5e9;
  color: #2e7d32;
}

/* Conflict Resolution Styles */
.conflict-screen {
  background: #eff6ff;
  border: 2px solid #3b82f6;
  border-radius: 8px;
  padding: 2rem;
}

.conflict-header {
  margin-bottom: 2rem;
}

.conflict-header h2 {
  color: #1e40af;
  margin-bottom: 0.5rem;
}

.conflict-header p {
  color: #1e3a8a;
  line-height: 1.6;
}

.server-version-box {
  background: white;
  border: 2px solid #10b981;
  border-radius: 8px;
  padding: 1.5rem;
  margin-bottom: 2rem;
}

.server-info {
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 2px solid #d1fae5;
}

.server-info h3 {
  color: #10b981;
  margin-bottom: 0.25rem;
}

.server-info small {
  color: #999;
}

.server-content {
  margin-bottom: 1.5rem;
  padding: 1rem;
  background: #f0fdf4;
  border-radius: 4px;
}

.server-content strong {
  display: block;
  color: #065f46;
  margin-bottom: 0.5rem;
}

.content-display {
  background: white;
  padding: 0.75rem;
  border-radius: 4px;
  margin-bottom: 0.75rem;
  color: #333;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 150px;
  overflow-y: auto;
}

.btn-copy {
  width: 100%;
  padding: 0.5rem;
  background: #10b981;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-copy:hover {
  background: #059669;
}

.conflict-form {
  background: white;
  border: 2px solid #2196f3;
  border-radius: 8px;
  padding: 1.5rem;
}

.conflict-form h3 {
  color: #2196f3;
  margin-bottom: 1rem;
}

.conflict-actions {
  display: flex;
  gap: 1rem;
  justify-content: flex-end;
  margin-top: 1.5rem;
}

.btn-submit {
  padding: 0.75rem 1.5rem;
  background: #2196f3;
  color: white;
  border: none;
  border-radius: 4px;
  font-weight: 600;
  cursor: pointer;
}

.btn-submit:hover:not(:disabled) {
  background: #0b7dda;
}

.btn-submit:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.btn-cancel {
  padding: 0.75rem 1.5rem;
  background: #666;
  color: white;
  border: none;
  border-radius: 4px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-cancel:hover {
  background: #555;
}

/* Regular Editor Styles */
.image-container {
  margin-bottom: 2rem;
  border-radius: 8px;
  overflow: hidden;
  background: #f5f5f5;
}

.image-container img {
  width: 100%;
  max-height: 400px;
  object-fit: cover;
}

.editor-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

label {
  font-weight: 600;
  color: #333;
}

textarea {
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-family: inherit;
  font-size: 1rem;
  resize: vertical;
}

textarea:focus {
  outline: none;
  border-color: #1976d2;
  box-shadow: 0 0 0 2px rgba(25, 118, 210, 0.1);
}

small {
  color: #999;
  font-size: 0.875rem;
}

.current-description {
  padding: 1rem;
  background: #f9f9f9;
  border-left: 4px solid #ddd;
}

.current-description strong {
  color: #666;
}

.current-description p {
  margin: 0.5rem 0 0 0;
  color: #333;
}

button {
  padding: 0.75rem 1.5rem;
  background: #1976d2;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

button:hover:not(:disabled) {
  background: #1565c0;
}

button:disabled {
  background: #ccc;
  cursor: not-allowed;
}
</style>
