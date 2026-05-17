import React, { useEffect, useState } from "react";
import { 
  View, 
  Text, 
  TextInput, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  StatusBar,
  Platform,
  ActivityIndicator,
  Modal
} from "react-native";
import { signOut } from "firebase/auth";
import { auth, db } from "../../firebaseConfig"; 
import { useRootNavigationState, useRouter } from "expo-router";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Index() {
  const [inputs, setInputs] = useState([{ text: "", priority: "P2" }]);
  const [name, setName] = useState("");
  const [tasks, setTasks] = useState([]); 
  const [isSaving, setIsSaving] = useState(false); 
  const [activeTaskIndex, setActiveTaskIndex] = useState(null); 

  // --- EDITING STATES ---
  const [editingIndex, setEditingIndex] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [editingPriority, setEditingPriority] = useState("");

  // Custom Modern Alert State
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({ title: "", message: "", type: "info" });
  
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const user = auth.currentUser;
  
  const showAlert = (title, message, type = "info") => {
    setAlertConfig({ title, message, type });
    setAlertVisible(true);
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!rootNavigationState?.key) return;
      try {
        if (user === null) {
          setTimeout(() => {
            router.replace("/tabs/login");
          }, 0);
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
            const formattedTasks = taskSnap.data().tasks.map(task => 
              typeof task === "string" ? { text: task, status: "pending", priority: "P2" } : task
            );
            setTasks(formattedTasks);
          }
        }
      } catch (error) {
        console.error("Error fetching data", error.message);
      }
    };
    fetchData();
  }, [rootNavigationState?.key, user]);

  const handleTextChange = (index, value) => {
    const updatedInputs = [...inputs];
    updatedInputs[index].text = value;
    setInputs(updatedInputs);
  };

  const handlePriorityChange = (index, selectedPriority) => {
    const updatedInputs = [...inputs];
    updatedInputs[index].priority = selectedPriority;
    setInputs(updatedInputs);
  };

  const duplicateButton = () => {
    setInputs([...inputs, { text: "", priority: "P2" }]);
  };

  const removeInput = (indexToRemove) => {
    if (inputs.length > 1) {
      setInputs(inputs.filter((_, index) => index !== indexToRemove));
    }
  };

  const addTask = async () => {
    const validInputs = inputs.filter(item => item.text.trim() !== "");
    
    if (validInputs.length === 0) {
      showAlert("Hold on!", "Please enter at least one task text.", "warning");
      return;
    }

    setIsSaving(true);

    try {
      const newTasksFormatted = validInputs.map(item => ({
        text: item.text.trim(),
        status: "pending",
        priority: item.priority
      }));

      const updateTasks = [...tasks, ...newTasksFormatted];
      
      await setDoc(doc(db, "tasks", user.uid), {
        tasks: updateTasks,
        createdAt: new Date(),
      });
      
      setTasks(updateTasks);
      setInputs([{ text: "", priority: "P2" }]); 
      showAlert("Success", `Saved ${validInputs.length} new tasks!`, "success");
    } catch (error) {
      showAlert("Error adding tasks", error.message, "danger");
    } finally {
      setIsSaving(false);
    }
  };

  const toggleTaskStatus = async (index) => {
    try {
      const taskRef = doc(db, "tasks", user.uid);
      const updatedTasks = [...tasks];
      
      updatedTasks[index].status = updatedTasks[index].status === "completed" ? "pending" : "completed";
      
      await updateDoc(taskRef, { tasks: updatedTasks });
      setTasks(updatedTasks);
      
      if (updatedTasks[index].status === "completed") {
        showAlert("Great work!", "Task marked as completed.", "success");
      }
    } catch (error) {
      showAlert("Status Update Failed", error.message, "danger");
    }
  };

  // --- START INLINE EDIT MODE ---
  const startEditing = (index, currentText, currentPriority) => {
    setEditingIndex(index);
    setEditingText(currentText);
    setEditingPriority(currentPriority || "P2");
    setActiveTaskIndex(null); 
  };

  // --- SAVE EDIT TRANSACTION TO DB ---
  const saveTaskEdit = async (index) => {
    if (editingText.trim() === "") {
      showAlert("Hold on!", "Task text cannot be empty.", "warning");
      return;
    }

    try {
      const taskRef = doc(db, "tasks", user.uid);
      const updatedTasks = [...tasks];
      
      // Update both properties within the exact same structured payload cleanly
      updatedTasks[index].text = editingText.trim();
      updatedTasks[index].priority = editingPriority;

      await updateDoc(taskRef, { tasks: updatedTasks });
      setTasks(updatedTasks);
      setEditingIndex(null); 
      showAlert("Updated", "Task updated successfully!", "success");
    } catch (error) {
      showAlert("Update Failed", error.message, "danger");
    }
  };

  const deleteTasks = async (index) => {
    try {
      const deleteRef = doc(db, "tasks", user.uid);
      const currentTasks = [...tasks];
      currentTasks.splice(index, 1);
      
      await updateDoc(deleteRef, { tasks: currentTasks });
      setTasks(currentTasks);
      setActiveTaskIndex(null);
      showAlert("Deleted", "Task has been removed.", "danger");
    } catch (error) {
      showAlert("Error deleting", error.message, "danger");
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      router.replace("/tabs/login");
    } catch (error) {
      showAlert("Logout Failed", error.message, "danger");
    }
  };

  const toggleTaskOptions = (index) => {
    if (editingIndex !== null) return; 
    setActiveTaskIndex(activeTaskIndex === index ? null : index);
  };

  const getPriorityStyle = (pLevel) => {
    switch(pLevel) {
      case "P1": return { text: "#EF4444", bg: "#FEE2E2" };
      case "P3": return { text: "#3B82F6", bg: "#DBEAFE" };
      default: return { text: "#F59E0B", bg: "#FEF3C7" }; 
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      
      {/* Alert Popups */}
      <Modal animationType="fade" transparent={true} visible={alertVisible} onRequestClose={() => setAlertVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[
              styles.modalIconContainer, 
              alertConfig.type === "success" && { backgroundColor: "#DCFCE7" },
              alertConfig.type === "danger" && { backgroundColor: "#FEE2E2" },
              alertConfig.type === "warning" && { backgroundColor: "#FEF3C7" },
            ]}>
              <Ionicons 
                name={alertConfig.type === "success" ? "checkmark-circle" : alertConfig.type === "danger" ? "alert-circle" : "warning"} 
                size={32} 
                color={alertConfig.type === "success" ? "#16A34A" : alertConfig.type === "danger" ? "#DC2626" : "#D97706"} 
              />
            </View>
            <Text style={styles.modalTitle}>{alertConfig.title}</Text>
            <Text style={styles.modalMessage}>{alertConfig.message}</Text>
            <TouchableOpacity 
              style={[
                styles.modalButton,
                alertConfig.type === "success" && { backgroundColor: "#16A34A" },
                alertConfig.type === "danger" && { backgroundColor: "#DC2626" },
                alertConfig.type === "warning" && { backgroundColor: "#D97706" },
              ]} 
              onPress={() => setAlertVisible(false)}
            >
              <Text style={styles.modalButtonText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        
        {/* Header Section */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.heading}>{name || "Focus Flow"}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={styles.logoutIconButton} activeOpacity={0.7}>
            <Ionicons name="log-out-outline" size={22} color="#EF4444" />
          </TouchableOpacity>
        </View>

        {/* Task Input Card */}
        <View style={styles.inputCard}>
          <Text style={styles.cardLabel}>Create New Tasks</Text>
          
          <View style={styles.card}>
            {inputs.map((inputItem, index) => (
              <View key={index} style={styles.inputRowContainer}>
                <View style={styles.inputWrapper}>
                  <View style={styles.numberBadge}>
                    <Text style={styles.numberText}>{index + 1}</Text>
                  </View>

                  <TextInput 
                    style={styles.input}
                    placeholder="What needs to be done?"
                    placeholderTextColor="#94A3B8"
                    value={inputItem.text}
                    onChangeText={(value) => handleTextChange(index, value)}
                    cursorColor="#6366F1"
                    editable={!isSaving}
                  />

                  {inputs.length > 1 ? (
                    <TouchableOpacity style={styles.removeButton} onPress={() => removeInput(index)} disabled={isSaving}>
                      <Ionicons name="trash-outline" size={18} color={isSaving ? "#E2E8F0" : "#F43F5E"} />
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.removeButtonPlaceholder} />
                  )}
                </View>

                {/* Priority Selector Pill Row */}
                <View style={styles.prioritySelectorRow}>
                  <Text style={styles.priorityLabel}>Set Priority:</Text>
                  <View style={styles.pillContainer}>
                    {["P1", "P2", "P3"].map((pLevel) => {
                      const colors = getPriorityStyle(pLevel);
                      const isSelected = inputItem.priority === pLevel;
                      return (
                        <TouchableOpacity
                          key={pLevel}
                          onPress={() => handlePriorityChange(index, pLevel)}
                          disabled={isSaving}
                          style={[
                            styles.priorityPill,
                            isSelected ? { backgroundColor: colors.bg, borderColor: colors.text } : styles.priorityPillUnselected
                          ]}
                        >
                          <Text style={[styles.priorityPillText, isSelected ? { color: colors.text } : { color: "#64748B" }]}>
                            {pLevel}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            ))}
          </View>

          <TouchableOpacity style={[styles.addMoreButton, isSaving && { opacity: 0.5 }]} onPress={duplicateButton} disabled={isSaving} activeOpacity={0.6}>
            <Ionicons name="add" size={18} color="#6366F1"/>
            <Text style={styles.addMoreText}>Add sub-task</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.submitButton, isSaving && styles.submitButtonDisabled]} onPress={addTask} disabled={isSaving} activeOpacity={0.8}>
            {isSaving ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Saving changes...</Text>
              </>
            ) : (
              <>
                <Text style={styles.submitButtonText}>Create Tasks</Text>
                <Ionicons name="paper-plane" size={16} color="#FFFFFF" />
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
            tasks.map((task, index) => {
              const badgeColors = getPriorityStyle(task.priority || "P2");
              const isEditingThisRow = editingIndex === index;

              return (
                <View key={index} style={[styles.taskWrapperBlock, task.status === "completed" && styles.taskCompletedBlock]}>
                  
                  {/* Task Display Layout Container */}
                  <TouchableOpacity 
                    style={[styles.savedTaskCard, isEditingThisRow && styles.savedTaskCardEditing]} 
                    onPress={() => toggleTaskOptions(index)} 
                    activeOpacity={isEditingThisRow ? 1 : 0.9}
                  >
                    <TouchableOpacity 
                      onPress={() => !isEditingThisRow && toggleTaskStatus(index)} 
                      hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                      disabled={isEditingThisRow}
                    >
                      <Ionicons 
                        name={task.status === "completed" ? "checkmark-circle" : "ellipse-outline"} 
                        size={24} 
                        color={task.status === "completed" ? "#10B981" : "#CBD5E1"} 
                        style={styles.taskIcon} 
                      />
                    </TouchableOpacity>

                    {/* DYNAMIC EDIT VIEW: Layout maps horizontally across parent flex parameters */}
                    {isEditingThisRow ? (
                      <View style={styles.inlineEditFormContainer}>
                        <TextInput
                          style={styles.inlineEditInput}
                          value={editingText}
                          onChangeText={setEditingText}
                          autoFocus={true}
                          cursorColor="#6366F1"
                        />
                        
                        {/* Corrected Inline Priority Selector Row */}
                        <View style={styles.inlinePriorityRow}>
                          <Text style={styles.inlinePriorityLabel}>Priority:</Text>
                          <View style={styles.pillContainer}>
                            {["P1", "P2", "P3"].map((pLevel) => {
                              const colors = getPriorityStyle(pLevel);
                              const isSelected = editingPriority === pLevel; // Fixed truthy comparison expression
                              return (
                                <TouchableOpacity
                                  key={pLevel}
                                  onPress={() => setEditingPriority(pLevel)}
                                  style={[
                                    styles.priorityPill,
                                    isSelected ? { backgroundColor: colors.bg, borderColor: colors.text } : styles.priorityPillUnselected
                                  ]}
                                >
                                  <Text style={[styles.priorityPillText, isSelected ? { color: colors.text } : { color: "#64748B" }]}>
                                    {pLevel}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                    ) : (
                      <Text style={[styles.savedTaskText, task.status === "completed" && styles.savedTaskTextCompleted]}>
                        {task.text}
                      </Text>
                    )}

                    {/* Display Badge strictly when view reading matches non-complete status parameters */}
                    {!isEditingThisRow && task.status !== "completed" && (
                      <View style={[styles.savedPriorityBadge, { backgroundColor: badgeColors.bg }]}>
                        <Text style={[styles.savedPriorityText, { color: badgeColors.text }]}>{task.priority || "P2"}</Text>
                      </View>
                    )}

                    {!isEditingThisRow && (
                      <Ionicons name={activeTaskIndex === index ? "chevron-up" : "chevron-down"} size={18} color="#94A3B8" />
                    )}
                  </TouchableOpacity>

                  {/* Options panel toggle matches specific functional view states */}
                  {isEditingThisRow ? (
                    <View style={styles.editControlsContainer}>
                      <TouchableOpacity style={[styles.inlineActionBtn, styles.saveBtn]} onPress={() => saveTaskEdit(index)}>
                        <Ionicons name="save-outline" size={14} color="#10B981" />
                        <Text style={styles.saveBtnText}>Save</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.inlineActionBtn, styles.cancelBtn]} onPress={() => setEditingIndex(null)}>
                        <Ionicons name="close-outline" size={14} color="#64748B" />
                        <Text style={styles.cancelBtnText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    activeTaskIndex === index && (
                      <View style={styles.optionsContainer}>
                        <TouchableOpacity style={[styles.optionItem, task.status === "completed" && { backgroundColor: '#FEF3C7' }]} onPress={() => toggleTaskStatus(index)}>
                          <Ionicons 
                            name={task.status === "completed" ? "refresh-circle-outline" : "checkmark-done-circle-outline"} 
                            size={16} 
                            color={task.status === "completed" ? "#D97706" : "#10B981"} 
                          />
                          <Text style={[styles.optionText, task.status === "completed" ? { color: "#D97706" } : { color: "#10B981" }]}>
                            {task.status === "completed" ? "Undo" : "Complete"}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.optionItem} onPress={() => startEditing(index, task.text, task.priority)}>
                          <Ionicons name="create-outline" size={16} color="#475569" />
                          <Text style={styles.optionText}>Edit</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity style={styles.optionItem}>
                          <Ionicons name="repeat-outline" size={16} color="#475569" />
                          <Text style={styles.optionText}>Repeat</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.optionItem}>
                          <Ionicons name="notifications-outline" size={16} color="#475569" />
                          <Text style={styles.optionText}>Reminder</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.optionItem, styles.deleteOption]} onPress={() => deleteTasks(index)}>
                          <Ionicons name="trash-outline" size={16} color="#EF4444" />
                          <Text style={[styles.optionText, styles.deleteOptionText]}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    )
                  )}
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Ionicons name="sparkles-outline" size={32} color="#6366F1" />
              </View>
              <Text style={styles.emptyTitle}>Clear schedule</Text>
              <Text style={styles.emptyText}>Nothing planned yet. Enter items above to map out your day.</Text>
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
    backgroundColor: "#F8FAFC", 
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  scrollContainer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20, 
    marginBottom: 28,
  },
  greeting: {
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },
  heading: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  logoutIconButton: {
    backgroundColor: "#FFFFFF",
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  inputCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 24,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 16,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  card: {
    gap: 16,
  },
  inputRowContainer: {
    backgroundColor: "#F8FAFC",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 12,
    gap: 10,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 4,
  },
  numberBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "#EEF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  numberText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6366F1",
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    fontSize: 15,
    color: "#0F172A",
    fontWeight: "500",
  },
  removeButton: {
    padding: 6,
  },
  removeButtonPlaceholder: {
    width: 30, 
  },
  prioritySelectorRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 10,
  },
  priorityLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  pillContainer: {
    flexDirection: "row",
    gap: 8,
  },
  priorityPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  priorityPillUnselected: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E2E8F0",
  },
  priorityPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  addMoreButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#F5F3FF",
    alignSelf: "flex-start",
  },
  addMoreText: {
    color: "#6366F1",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 4,
  },
  submitButton: {
    backgroundColor: "#6366F1",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  submitButtonDisabled: {
    backgroundColor: "#9333EA",
    opacity: 0.6,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  badgeCount: {
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: "#475569",
    fontWeight: "700",
    fontSize: 12,
  },
  tasksContainer: {
    gap: 12,
  },
  taskWrapperBlock: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
  },
  taskCompletedBlock: {
    borderColor: "#D1FAE5",
    backgroundColor: "#F0FDF4",
  },
  savedTaskCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  savedTaskCardEditing: {
    alignItems: "flex-start",
  },
  taskIcon: {
    marginRight: 12,
    marginTop: Platform.OS === "ios" ? 2 : 4,
  },
  savedTaskText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    color: "#334155",
    lineHeight: 20,
  },
  inlineEditFormContainer: {
    flex: 1,
    gap: 12,
    paddingRight: 4,
  },
  inlineEditInput: {
    fontSize: 15,
    fontWeight: "500",
    color: "#0F172A",
    backgroundColor: "#F1F5F9",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    width: "100%",
  },
  inlinePriorityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inlinePriorityLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  savedTaskTextCompleted: {
    color: "#94A3B8",
    textDecorationLine: "line-through",
  },
  savedPriorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 10,
  },
  savedPriorityText: {
    fontSize: 11,
    fontWeight: "800",
  },
  optionsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    backgroundColor: "#F8FAFC",
    paddingVertical: 10,
  },
  editControlsContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    backgroundColor: "#F8FAFC",
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  inlineActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  saveBtn: {
    backgroundColor: "#DCFCE7",
    borderColor: "#10B981",
  },
  saveBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#16A34A",
  },
  cancelBtn: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E2E8F0",
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  optionItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  optionText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
  },
  deleteOption: {
    backgroundColor: "#FEF2F2",
  },
  deleteOptionText: {
    color: "#EF4444",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  emptyIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  emptyText: {
    color: "#64748B",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    maxWidth: 320,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  modalButton: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#6366F1",
    alignItems: "center",
  },
  modalButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
});
