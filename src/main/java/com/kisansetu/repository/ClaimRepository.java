package com.kisansetu.repository;

import com.kisansetu.domain.Claim;
import com.kisansetu.insights.ClaimFact;
import com.kisansetu.domain.enums.ClaimStatus;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ClaimRepository extends JpaRepository<Claim, Long> {

    @EntityGraph(attributePaths = "farmer")
    List<Claim> findByFarmer_IdIn(Collection<Long> farmerIds);

    List<Claim> findByFarmer_IdOrderByFinancialYearDescIdDesc(Long farmerId);

    @Override
    @EntityGraph(attributePaths = "farmer")
    Page<Claim> findAll(Pageable pageable);

    /** Only the columns analytics needs: no farmer, no personal data. */
    @Query("select new com.kisansetu.insights.ClaimFact(c.claimType, c.financialYear, c.status, c.loanAmount, "
            + "c.claimAmount, c.createdAt, c.updatedAt) from Claim c")
    List<ClaimFact> facts(Pageable pageable);

    @EntityGraph(attributePaths = "farmer")
    Page<Claim> findByStatus(ClaimStatus status, Pageable pageable);
}
