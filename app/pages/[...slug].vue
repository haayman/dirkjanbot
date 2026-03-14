<template>
  <div class="alt-text-editor">
    <h1>Dirkjan Alt-Text Editor</h1>

    <div v-if="loading" class="loading">
      <p>Laden...</p>
    </div>

    <div v-else-if="error" class="error">
      <p>❌ Error: {{ error }}</p>
    </div>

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
const postId = route.params.id
  ? Array.isArray(route.params.id)
    ? route.params.id[0]
    : route.params.id
  : "";

const loading = ref(true);
const error = ref("");
const success = ref(false);
const submitting = ref(false);

const post = ref<any>(null);
const mediaUrl = ref("");
const mediaId = ref("");
const currentDescription = ref("");
const newDescription = ref("");

onMounted(async () => {
  await fetchPost();
});

const fetchPost = async () => {
  try {
    loading.value = true;
    error.value = "";
    success.value = false;

    const response = await fetch(`/api/posts/${postId}`);

    if (!response.ok) {
      throw new Error(`Failed to fetch post: ${response.statusText}`);
    }

    const data = await response.json();

    post.value = data;
    mediaUrl.value = data.image_url;
    mediaId.value = data.media_id;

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

    const response = await fetch(`/api/posts/${postId}/media`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        post_id: postId,
        media_id: mediaId.value,
        description: newDescription.value,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to update description: ${response.statusText}`);
    }

    success.value = true;
    currentDescription.value = newDescription.value;

    setTimeout(() => {
      success.value = false;
    }, 3000);
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Unknown error";
  } finally {
    submitting.value = false;
  }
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
