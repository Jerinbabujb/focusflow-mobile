import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator } from "react-native";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../../firebaseConfig";
import { useRouter } from "expo-router";
// 1. Import Ionicons from Expo's built-in vector icons
import { Ionicons } from "@expo/vector-icons";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentState, setCurrentState] = useState("Sign up");
  const [loading, setLoading] = useState(false);
  // 2. Add a state to track password visibility
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const toggleState = (state) => {
    setCurrentState(state);
    setName("");
    setConfirmPassword("");
    setPassword("");
    setShowPassword(false); // Reset visibility when switching screens
  };

  const handleAuth = async () => {
    if (email === "" || password === "") {
      Alert.alert("Error", "Please fill in your email and password");
      return;
    }
    
    if (currentState === "Sign up" && password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      if (currentState === "Sign up") {
        const userCredentials = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredentials.user;
        
        await updateProfile(user, {
          displayName: name
        });
        
        await setDoc(doc(db, "users", user.uid), {
          name: name,
          email: email,
          createdAt: new Date(),
        });
        console.log("Database write successful! Document created.");
        setCurrentState("Log in");
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        console.log("Login Success!");
    router.replace("/tabs");
      }

    } catch (error) {
      Alert.alert("Auth failed", error.message);
    } finally {
      setLoading(false); 
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === "ios" ? "padding" : "height"} 
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        
        <View style={styles.headerContainer}>
          <Text style={styles.heading}>Focus Flow</Text>
          <Text style={styles.subHeading}>
            {currentState === "Sign up" ? "Create your productivity hub" : "Welcome back to your tasks"}
          </Text>
        </View>

        <View style={styles.formContainer}>
          {currentState === "Sign up" && (
            <View>
              <Text style={styles.label}>Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your name"
                placeholderTextColor="#999"
                value={name}
                onChangeText={setName}
                cursorColor="#004AC6"
                selectionColor="#004AC6"
              />
            </View>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor="#999"
            value={email}
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={setEmail}
            // 3. Force cursor colors so the indicator is always visible
            cursorColor="#004AC6" 
            selectionColor="#004AC6"
          />

          <Text style={styles.label}>Password</Text>
          {/* 4. Wrapped Password in a container for the icon */}
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Enter your password"
              placeholderTextColor="#999"
              secureTextEntry={!showPassword} // Toggle visibility
              value={password}
              onChangeText={setPassword}
              cursorColor="#004AC6"
              selectionColor="#004AC6"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
              <Ionicons 
                name={showPassword ? "eye-off-outline" : "eye-outline"} 
                size={20} 
                color="#706E6B" 
              />
            </TouchableOpacity>
          </View>

          {currentState === "Sign up" && (
            <View>
              <Text style={styles.label}>Confirm Password</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Confirm password"
                  placeholderTextColor="#999"
                  secureTextEntry={!showPassword}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  cursorColor="#004AC6"
                  selectionColor="#004AC6"
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
                  <Ionicons 
                    name={showPassword ? "eye-off-outline" : "eye-outline"} 
                    size={20} 
                    color="#706E6B" 
                  />
                </TouchableOpacity>
              </View>
            </View>
          )}

          <TouchableOpacity 
            onPress={handleAuth} 
            style={styles.primaryButton} 
            activeOpacity={0.8}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>{currentState}</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          {currentState === "Sign up" ? (
            <Text style={styles.footerText}>
              Already have an account?{" "}
              <Text style={styles.linkText} onPress={() => toggleState("Log in")}>Log in</Text>
            </Text>
          ) : (
            <Text style={styles.footerText}>
              Don't have an account?{" "}
              <Text style={styles.linkText} onPress={() => toggleState("Sign up")}>Sign up</Text>
            </Text>
          )}
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FAF7F2",
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  headerContainer: {
    marginBottom: 32,
  },
  heading: {
    fontSize: 36,
    fontWeight: "800",
    color: "#004AC6", 
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subHeading: {
    fontSize: 16,
    color: "#706E6B", 
    fontWeight: "500",
  },
  formContainer: {
    backgroundColor: "#FFFFFF", 
    padding: 24,
    borderRadius: 16,
    shadowColor: "#004AC6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4A4844",
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    backgroundColor: "#FDFDFD",
    borderWidth: 1,
    borderColor: "#E6E3DE",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    fontSize: 16,
    color: "#2C2A29",
    marginBottom: 8,
  },
  // --- New Styles for Password Container ---
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FDFDFD",
    borderWidth: 1,
    borderColor: "#E6E3DE",
    borderRadius: 10,
    marginBottom: 8,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: "#2C2A29",
  },
  eyeIcon: {
    padding: 12,
  },
  // ----------------------------------------
  primaryButton: {
    backgroundColor: "#004AC6", 
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    shadowColor: "#004AC6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  footer: {
    marginTop: 24,
    alignItems: "center",
  },
  footerText: {
    fontSize: 14,
    color: "#706E6B",
  },
  linkText: {
    color: "#004AC6",
    fontWeight: "700",
  },
});