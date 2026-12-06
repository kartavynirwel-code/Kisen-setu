package com.kisansetu.insights;

import java.util.List;

public record ScreenResponse(List<ScreenWarning> warnings, int rowsScreened, boolean truncated) {
}
