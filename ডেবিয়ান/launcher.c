#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

int main(int argc, char *argv[]) {
  const char *script = "/opt/result-engine/app_runner.py";
  char **args = calloc((size_t)argc + 2, sizeof(char *));
  if (!args) {
    perror("calloc");
    return 1;
  }
  args[0] = "python3";
  args[1] = (char *)script;
  for (int i = 1; i < argc; i++) {
    args[i + 1] = argv[i];
  }
  args[argc + 1] = NULL;
  execvp("python3", args);
  perror("Failed to start Result Engine");
  free(args);
  return 1;
}
