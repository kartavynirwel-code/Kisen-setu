package com.kisansetu.repository;

import com.kisansetu.domain.ValidationError;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ValidationErrorRepository extends JpaRepository<ValidationError, Long> {

    List<ValidationError> findByBatch_IdOrderByRowNoAscIdAsc(Long batchId);

    /** [errorCode, count] over all batches, errors only (warnings are not errors). */
    @Query("select e.errorCode, count(e) from ValidationError e "
            + "where e.severity = com.kisansetu.domain.enums.Severity.ERROR group by e.errorCode")
    List<Object[]> errorCounts();
}
