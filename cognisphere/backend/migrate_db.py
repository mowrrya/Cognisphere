import sqlite3
import os

db_path = "cognisphere.db"

def migrate():
    if not os.path.exists(db_path):
        print("Database not found, init_db will create it.")
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    print(f"Migrating {db_path}...")
    
    try:
        # Add success_rate
        cursor.execute("ALTER TABLE memory_graph ADD COLUMN success_rate FLOAT DEFAULT 0.0")
        print("Added success_rate column.")
    except Exception as e:
        print(f"success_rate might already exist: {e}")

    try:
        # Add path_reliability
        cursor.execute("ALTER TABLE memory_graph ADD COLUMN path_reliability FLOAT DEFAULT 0.0")
        print("Added path_reliability column.")
    except Exception as e:
        print(f"path_reliability might already exist: {e}")

    try:
        # Add ui_metadata
        cursor.execute("ALTER TABLE memory_graph ADD COLUMN ui_metadata JSON DEFAULT '{}'")
        print("Added ui_metadata column.")
    except Exception as e:
        print(f"ui_metadata might already exist: {e}")

    conn.commit()
    conn.close()
    print("Migration complete.")

if __name__ == "__main__":
    migrate()
