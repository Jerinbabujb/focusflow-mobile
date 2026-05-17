import React, { useEffect, useState } from "react";
import { 
  View, 
  Text, 
  TextInput, 
  StyleSheet, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  StatusBar,
  Platform,
  ActivityIndicator // Imported for the spinner effect
} from "react-native";
import { signOut } from "firebase/auth";
import { auth, db } from "../../firebaseConfig"; 
import { useRootNavigationState, useRouter } from "expo-router";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Index() {
  const [text, setText] = useState([""]);
  const [name, setName] = useState("");
  const [tasks, setTasks] = useState([]);
  const [isSaving, setIsSaving] = useState(false); // Track loading state
  
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const user = auth.currentUser;
  
  useEffect(() => {
    const fetchData = async () => {
      if (!rootNavigationState?.key) return;
      try {
        if (user === null) {
          router.replace("/tabs/login");
          return;
        }
        if (user) {
          const docRef = doc(db, "users", user.uid);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            setName(docSnap.data().name);
          }
          
          const taskRef = doc(db, "tasks", user.uid);
          const taskSnap = await getDoc(taskRef);
          
          if (taskSnap.exists() && taskSnap.data().tasks) {
            setTasks(taskSnap.data().tasks);
          }
        }
      } catch (error) {
        console.error("Error fetching data", error.message);
      }
    };
    fetchData();
  }, [rootNavigationState?.key]);

  const handleInput = (index, value) => {
    const updatedInputs = [...text];
    updatedInputs[index] = value;
    setText(updatedInputs);
  };

  const duplicateButton = () => {
    setText([...text, '']);
  };

  const removeInput = (indexToRemove) => {
    if (text.length > 1) {
      setText(text.filter((_, index) => index !== indexToRemove));
    }
  };

  const addTask = async () => {
    const validTasks = text.filter(t => t.trim() !== "");
    
    if (validTasks.length === 0) {
      Alert.alert("Hold on!", "Please enter at least one task.");
      return;
    }

    setIsSaving(true); // Start loading animation

    try {
      const updateTasks = [...tasks, ...validTasks];
      await setDoc(doc(db, "tasks", user.uid), {
        tasks: updateTasks,
        createdAt: new Date(),
      });
      
      setTasks(updateTasks);
      setText([""]); 
      Alert.alert("Success", `Saved ${validTasks.length} tasks!`);
    } catch (error) {
      Alert.alert("Error adding tasks", error.message);
    } finally {
      setIsSaving(false); // Stop loading animation regardless of success or failure
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      router.replace("/tabs/login");
    } catch (error) {
      Alert.alert("Logout Failed", error.message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F4F6F9" />
      
      <ScrollView 
        contentContainerStyle={styles.scrollContainer} 
        showsVerticalScrollIndicator={false}
      >
        
        {/* Header Section */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good to see you, {name || "User"} 👋</Text>
            <Text style={styles.heading}>Focus Flow</Text>
          </View>
          <TouchableOpacity onPress={logout} style={styles.logoutIconButton}>
            <Ionicons name="log-out-outline" size={22} color="#4F46E5" />
          </TouchableOpacity>
        </View>

        {/* Task Input Card */}
        <View style={styles.inputCard}>
          <Text style={styles.cardLabel}>Create New Tasks</Text>
          
          <View style={styles.card}>
            {text.map((inputValue, index) => (
              <View key={index} style={styles.inputWrapper}>
                
                {/* Number Badge */}
                <View style={styles.numberBadge}>
                  <Text style={styles.numberText}>{index + 1}</Text>
                </View>

                {/* Text Input */}
                <TextInput 
                  style={styles.input}
                  placeholder="What needs to be done?"
                  placeholderTextColor="#9CA3AF"
                  value={inputValue}
                  onChangeText={(value) => handleInput(index, value)}
                  cursorColor="#4F46E5"
                  editable={!isSaving} // Disable typing while saving
                />

                {/* Delete Button */}
                {text.length > 1 ? (
                  <TouchableOpacity 
                    style={styles.removeButton} 
                    onPress={() => removeInput(index)}
                    disabled={isSaving} // Disable deletion while saving
                  >
                    <Ionicons name="close-circle" size={22} color={isSaving ? "#F3F4F6" : "#EF4444"} />
                  </TouchableOpacity>
                ) : (
                  <View style={styles.removeButtonPlaceholder} />
                )}
              </View>
            ))}
          </View>

          {/* Add Another Field Button */}
          <TouchableOpacity 
            style={[styles.addMoreButton, isSaving && { opacity: 0.5 }]} 
            onPress={duplicateButton}
            disabled={isSaving}
          >
            <Ionicons name="add-circle" size={20} color="#4F46E5"/>
            <Text style={styles.addMoreText}>Add another sub-task</Text>
          </TouchableOpacity>

          {/* Submit Button */}
          <TouchableOpacity 
            style={[styles.submitButton, isSaving && styles.submitButtonDisabled]} 
            onPress={addTask}
            disabled={isSaving} // Prevent accidental double submissions
          >
            {isSaving ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Saving Tasks...</Text>
              </>
            ) : (
              <>
                <Text style={styles.submitButtonText}>Save Tasks</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Section Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daily Tasks</Text>
          <View style={styles.badgeCount}>
            <Text style={styles.badgeText}>{tasks.length}</Text>
          </View>
        </View>
        
        {/* Render Saved Tasks */}
        <View style={styles.tasksContainer}>
          {tasks.length > 0 ? (
            tasks.map((task, index) => (
              <View key={index} style={styles.savedTaskCard}>
                <Ionicons name="ellipse-outline" size={24} color="#D1D5DB" style={styles.taskIcon} />
                <Text style={styles.savedTaskText}>{task}</Text>
              </View>
            ))
          ) : (
            /* Empty State */
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Ionicons name="leaf-outline" size={48} color="#4F46E5" />
              </View>
              <Text style={styles.emptyTitle}>All clear for now!</Text>
              <Text style={styles.emptyText}>Add some tasks above to get started.</Text>
            </View>
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F6F9", 
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  scrollContainer: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 24, 
    marginBottom: 32,
  },
  greeting: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  heading: {
    fontSize: 32,
    fontWeight: "900",
    color: "#111827",
    letterSpacing: -0.5,
  },
  logoutIconButton: {
    backgroundColor: "#FFFFFF",
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  inputCard: {
    backgroundColor: "#FFFFFF",
    padding: 24,
    borderRadius: 28,
    marginBottom: 32,
    shadowColor: "#111827",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 4, 
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: "#374151",
    marginBottom: 20,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  card: {
    gap: 14,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingRight: 12,
  },
  numberBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 12,
  },
  numberText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#4F46E5",
  },
  input: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#111827",
    fontWeight: "500",
  },
  removeButton: {
    padding: 8,
  },
  removeButtonPlaceholder: {
    width: 38, 
  },
  addMoreButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 24,
    alignSelf: "flex-start",
  },
  addMoreText: {
    color: "#4F46E5",
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },
  submitButton: {
    backgroundColor: "#4F46E5",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 16,
    borderRadius: 16,
    gap: 10,
    shadowColor: "#4F46E5",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
  submitButtonDisabled: {
    backgroundColor: "#818CF8", // Softer Indigo shade to indicate active state
    shadowOpacity: 0.1, // Dial back shadow reflection while processing
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  badgeCount: {
    backgroundColor: "#E0E7FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: "#4F46E5",
    fontWeight: "800",
    fontSize: 14,
  },
  tasksContainer: {
    gap: 12,
  },
  savedTaskCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  taskIcon: {
    marginRight: 14,
  },
  savedTaskText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    color: "#374151",
    lineHeight: 22,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    backgroundColor: "#FFFFFF",
    paddingVertical: 48,
    paddingHorizontal: 24,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    color: "#111827",
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 8,
  },
  emptyText: {
    color: "#6B7280",
    fontSize: 15,
    fontWeight: "500",
    textAlign: "center",
  },
});