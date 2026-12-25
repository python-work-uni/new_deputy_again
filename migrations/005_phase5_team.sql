CREATE TABLE IF NOT EXISTS news_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL CHECK (length(trim(title)) > 0),
        body TEXT NOT NULL CHECK (length(trim(body)) > 0),
        author_id INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_news_posts_created_at_id
        ON news_posts(created_at DESC, id DESC);

      CREATE TABLE IF NOT EXISTS channels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL COLLATE NOCASE CHECK (length(trim(name)) > 0),
        created_by INTEGER REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_channels_name_nocase
        ON channels(name COLLATE NOCASE);

      CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL DEFAULT 'direct' CHECK (type IN ('direct')),
        user_low_id INTEGER NOT NULL REFERENCES users(id),
        user_high_id INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (user_low_id < user_high_id)
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_canonical_pair
        ON conversations(user_low_id, user_high_id);

      CREATE TABLE IF NOT EXISTS conversation_participants (
        conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (conversation_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_id INTEGER REFERENCES channels(id) ON DELETE CASCADE,
        conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
        author_id INTEGER NOT NULL REFERENCES users(id),
        body TEXT NOT NULL CHECK (length(trim(body)) > 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (
          (channel_id IS NOT NULL AND conversation_id IS NULL) OR
          (channel_id IS NULL AND conversation_id IS NOT NULL)
        )
      );

      CREATE INDEX IF NOT EXISTS idx_messages_channel_created_at
        ON messages(channel_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_messages_conversation_created_at
        ON messages(conversation_id, created_at);

      CREATE TABLE IF NOT EXISTS read_markers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        channel_id INTEGER REFERENCES channels(id) ON DELETE CASCADE,
        conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
        last_read_message_id INTEGER,
        last_read_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (
          (channel_id IS NOT NULL AND conversation_id IS NULL) OR
          (channel_id IS NULL AND conversation_id IS NOT NULL)
        )
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_read_markers_user_channel
        ON read_markers(user_id, channel_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_read_markers_user_conversation
        ON read_markers(user_id, conversation_id);
