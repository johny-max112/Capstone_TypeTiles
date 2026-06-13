import { useAuth } from "../../contexts/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: "12px",
      }}
    >
      <h1>Type Tiles</h1>

      <button
        onClick={() =>
          login({
            id: 1,
            username: "admin",
            role: "ADMIN",
          })
        }
      >
        Login as Admin
      </button>

      <button
        onClick={() =>
          login({
            id: 2,
            username: "teacher1",
            role: "TEACHER",
          })
        }
      >
        Login as Teacher
      </button>

      <button
        onClick={() =>
          login({
            id: 3,
            username: "student1",
            role: "STUDENT",
          })
        }
      >
        Login as Student
      </button>
    </div>
  );
}