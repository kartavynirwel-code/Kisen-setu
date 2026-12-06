// KisanSetu CI pipeline (Declarative). Replaces .github/workflows/ci.yml.
//
// What it needs on the Jenkins side
//   Plugins : Pipeline, Git, Docker Pipeline, Credentials Binding, JUnit, Timestamper, Workspace Cleanup.
//             Use a Multibranch Pipeline job, so that `branch` and `changeRequest()` work.
//   Agent   : label "docker": Docker engine, and the Jenkins user is allowed to run docker (Testcontainers needs it).
//   Tools   : Manage Jenkins > Tools: a JDK named "jdk21" and a Maven named "maven-3.9". Rename them below if yours differ.
//   Secret  : a "Username with password" credential with id "dockerhub-credentials" (Docker Hub user + access token).
//
// Flow: security scans -> build and test (3 in parallel) -> build images -> scan images -> push (main only).
// The images are pushed only after every earlier stage has passed.

pipeline {
    agent { label 'docker' }

    options {
        timestamps()
        timeout(time: 60, unit: 'MINUTES')
        disableConcurrentBuilds(abortPrevious: true)
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    tools {
        jdk 'jdk21'
        maven 'maven-3.9'
    }

    environment {
        // Change the account if your images live somewhere else.
        DOCKERHUB_USER = 'kartavyanirwel'
        APP_IMAGE      = "${DOCKERHUB_USER}/kisansetu"
        INSIGHTS_IMAGE = "${DOCKERHUB_USER}/kisansetu-insights"

        // Pin these to exact versions once you have settled on them; "latest" keeps the scanners' rules current.
        GITLEAKS_IMAGE = 'zricethezav/gitleaks:latest'
        SEMGREP_IMAGE  = 'semgrep/semgrep:latest'
        TRIVY_IMAGE    = 'aquasec/trivy:latest'
    }

    stages {
        stage('Prepare') {
            steps {
                script {
                    env.IMAGE_TAG = sh(returnStdout: true, script: 'git rev-parse --short=7 HEAD').trim()
                }
                sh '''
                    echo "Building commit ${IMAGE_TAG}"
                    java -version
                    mvn -version
                    docker version --format 'docker {{.Server.Version}}'
                '''
            }
        }

        stage('Security scans') {
            parallel {
                stage('Secrets (gitleaks)') {
                    steps {
                        // Scans the git history, so make sure the job does a full (not shallow) checkout.
                        sh '''
                            docker run --rm -v "$WORKSPACE:/repo" "$GITLEAKS_IMAGE" \
                                detect --source /repo --redact --no-banner
                        '''
                    }
                }

                stage('Static analysis (Semgrep)') {
                    steps {
                        sh '''
                            docker run --rm -v "$WORKSPACE:/src" -w /src "$SEMGREP_IMAGE" \
                                semgrep scan --config p/java --config p/python --config p/owasp-top-ten \
                                --error --metrics=off src insights/app
                        '''
                    }
                }

                stage('Dependencies and config (Trivy)') {
                    steps {
                        sh '''
                            docker run --rm -v "$WORKSPACE:/src" -v trivy-cache:/root/.cache "$TRIVY_IMAGE" \
                                fs --scanners vuln,secret,misconfig --severity HIGH,CRITICAL --ignore-unfixed \
                                --exit-code 1 \
                                --skip-dirs /src/frontend/node_modules --skip-dirs /src/target \
                                --skip-dirs /src/insights/.venv /src
                        '''
                    }
                }
            }
        }

        stage('Build and test') {
            parallel {
                stage('Backend (Maven)') {
                    steps {
                        // Runs the Testcontainers MySQL tests too, which is why this agent needs Docker.
                        sh 'mvn -B verify'
                    }
                    post {
                        always {
                            junit allowEmptyResults: true, testResults: 'target/surefire-reports/*.xml'
                        }
                    }
                }

                stage('Frontend (React)') {
                    agent {
                        docker {
                            image 'node:22-alpine'
                            reuseNode true
                            args '-e HOME=/tmp -e npm_config_cache=/tmp/.npm'
                        }
                    }
                    steps {
                        dir('frontend') {
                            sh '''
                                npm ci
                                npm test
                                npm audit --audit-level=high
                                BUILD_OUT="$WORKSPACE/build/ui-dist" npm run build
                            '''
                        }
                    }
                }

                stage('Python service') {
                    agent {
                        docker {
                            image 'python:3.12-slim'
                            reuseNode true
                            args '-e HOME=/tmp -e PIP_CACHE_DIR=/tmp/pip-cache'
                        }
                    }
                    steps {
                        dir('insights') {
                            sh '''
                                python -m venv /tmp/insights-venv
                                . /tmp/insights-venv/bin/activate
                                pip install --quiet -r requirements-dev.txt
                                ruff check .
                                pytest --junitxml=pytest-report.xml
                                pip-audit -r requirements.txt
                            '''
                        }
                    }
                    post {
                        always {
                            junit allowEmptyResults: true, testResults: 'insights/pytest-report.xml'
                        }
                    }
                }
            }
        }

        stage('Build images') {
            steps {
                // The app Dockerfile builds the React UI in its own Node stage.
                sh '''
                    docker build -t "$APP_IMAGE:$IMAGE_TAG" .
                    docker build -t "$INSIGHTS_IMAGE:$IMAGE_TAG" ./insights
                '''
            }
        }

        stage('Scan images') {
            parallel {
                stage('App image') {
                    steps {
                        sh '''
                            docker save "$APP_IMAGE:$IMAGE_TAG" -o "$WORKSPACE/app-image.tar"
                            docker run --rm -v "$WORKSPACE:/work" -v trivy-cache:/root/.cache "$TRIVY_IMAGE" \
                                image --input /work/app-image.tar --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1
                        '''
                    }
                }

                stage('Insights image') {
                    steps {
                        sh '''
                            docker save "$INSIGHTS_IMAGE:$IMAGE_TAG" -o "$WORKSPACE/insights-image.tar"
                            docker run --rm -v "$WORKSPACE:/work" -v trivy-cache:/root/.cache "$TRIVY_IMAGE" \
                                image --input /work/insights-image.tar --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1
                        '''
                    }
                }
            }
        }

        stage('Push images') {
            when {
                allOf {
                    branch 'main'
                    not { changeRequest() }
                }
            }
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub-credentials',
                                                  usernameVariable: 'DH_USER', passwordVariable: 'DH_TOKEN')]) {
                    sh '''
                        echo "$DH_TOKEN" | docker login -u "$DH_USER" --password-stdin
                        for IMG in "$APP_IMAGE" "$INSIGHTS_IMAGE"; do
                            docker tag "$IMG:$IMAGE_TAG" "$IMG:latest"
                            docker push "$IMG:$IMAGE_TAG"
                            docker push "$IMG:latest"
                        done
                    '''
                }
            }
            post {
                always {
                    sh 'docker logout || true'
                }
            }
        }
    }

    post {
        always {
            sh '''
                docker image rm -f "$APP_IMAGE:$IMAGE_TAG" "$INSIGHTS_IMAGE:$IMAGE_TAG" "$APP_IMAGE:latest" "$INSIGHTS_IMAGE:latest" || true
                rm -f "$WORKSPACE/app-image.tar" "$WORKSPACE/insights-image.tar"
            '''
            cleanWs(deleteDirs: true, notFailBuild: true)
        }
        // failure {
        //     mail to: 'you@example.com', subject: "KisanSetu build failed: ${env.JOB_NAME} #${env.BUILD_NUMBER}", body: "${env.BUILD_URL}"
        // }
    }
}
